import "server-only";
import { timingSafeEqual } from "node:crypto";
import { sendNotification, WebPushError } from "web-push";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const endpointPattern =
  /^https:\/\/(?:fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)?web\.push\.apple\.com)\/[^\s]+$/;

export async function POST(request: Request) {
  const expected = process.env.CRON_SECRET;
  const provided = Buffer.from(request.headers.get("authorization") ?? "");
  const key = Buffer.from("Bearer " + expected);
  if (
    !expected ||
    expected.length < 32 ||
    provided.length !== key.length ||
    !timingSafeEqual(provided, key)
  )
    return new Response(null, { status: 401, headers });
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject)
    return new Response(null, { status: 503, headers });
  try {
    const client = createSupabaseAdminClient();
    const scheduled = await client.rpc("schedule_deadline_reminders");
    if (scheduled.error) throw Error("schedule");
    const claimed = await client.rpc("claim_push_deliveries");
    if (claimed.error) throw Error("claim");
    const results = await Promise.all(
      (
        claimed.data as {
          notification_id: string;
          endpoint: string;
          p256dh: string;
          auth_key: string;
          attempts: number;
        }[]
      ).map(async (row) => {
        let status = 410;
        if (endpointPattern.test(row.endpoint)) {
          try {
            const result = await sendNotification(
              {
                endpoint: row.endpoint,
                keys: { p256dh: row.p256dh, auth: row.auth_key },
              },
              JSON.stringify({ tag: row.notification_id }),
              {
                TTL: 3600,
                timeout: 8000,
                vapidDetails: { subject, publicKey, privateKey },
              },
            );
            status = result.statusCode;
          } catch (e) {
            status = e instanceof WebPushError ? e.statusCode : 0;
          }
        }
        const saved = await client.rpc("record_push_result", {
          nid: row.notification_id,
          url: row.endpoint,
          attempt: row.attempts,
          result: status,
        });
        return !saved.error && status >= 200 && status < 300;
      }),
    );
    return Response.json(
      {
        scheduled: scheduled.data,
        attempted: results.length,
        accepted: results.filter(Boolean).length,
      },
      { headers },
    );
  } catch {
    return Response.json(
      { error: "Job unavailable" },
      { status: 503, headers },
    );
  }
}
