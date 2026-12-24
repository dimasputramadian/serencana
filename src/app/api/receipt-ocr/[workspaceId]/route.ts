import "server-only";

import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { maxReceiptBytes, maxReceiptText, receiptImageMatches } from "@/features/advanced/receipt";

const headers = { "Cache-Control": "private, no-store" };
const fail = (status: number) => new Response(null, { status, headers });

async function boundedBody(body: ReadableStream<Uint8Array> | null, maximum: number) {
  if (!body) return null;
  const reader = body.getReader();
  const parts: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > maximum) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.length;
  }
  return bytes;
}

export async function POST(request: Request, { params }: { params: Promise<{ workspaceId: string }> }) {
  const parsed = z.uuid().safeParse((await params).workspaceId);
  if (!parsed.success) return fail(404);
  const client = await createSupabaseServerClient();
  if (!client) return fail(503);
  const { data: { user } } = await client.auth.getUser();
  if (!user) return fail(401);
  const access = await client.rpc("workspace_advanced_access", { ws: parsed.data });
  if (!access.data?.features?.includes("receipt_ocr")) return fail(403);

  const endpoint = process.env.RECEIPT_OCR_URL;
  const secret = process.env.RECEIPT_OCR_TOKEN;
  if (!endpoint || !secret) return fail(503);
  const type = request.headers.get("content-type") ?? "";
  if (!["image/jpeg", "image/png"].includes(type)) return fail(415);
  try {
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || url.username || url.password || url.hash) return fail(503);
    const bytes = await boundedBody(request.body, maxReceiptBytes);
    if (!bytes) return fail(413);
    if (!receiptImageMatches(type, bytes)) return fail(415);

    const usage = await createSupabaseAdminClient().rpc("consume_ocr_usage", { ws: parsed.data, actor: user.id });
    if (usage.error) return fail(usage.error.code === "42501" ? 403 : 503);
    if (!usage.data) return fail(429);
    const response = await fetch(url, {
      method: "POST",
      headers: { Authorization: "Bearer " + secret, "Content-Type": type },
      body: bytes,
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return fail(502);
    const output = await boundedBody(response.body, maxReceiptText * 6 + 128);
    if (!output) return fail(502);
    const result = z.object({ text: z.string().min(1).max(maxReceiptText) })
      .safeParse(JSON.parse(new TextDecoder().decode(output)));
    return result.success ? Response.json({ text: result.data.text }, { headers }) : fail(502);
  } catch {
    return fail(503);
  }
}
