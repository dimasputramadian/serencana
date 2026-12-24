"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAccount } from "@/features/auth/server";

export type AdvancedResult = "ready" | "saved" | "invalid" | "denied" | "failed";

export async function mutateAdvanced(_: AdvancedResult, form: FormData): Promise<AdvancedResult> {
  const get = (key: string) => String(form.get(key) ?? "").trim();
  const ws = z.uuid().safeParse(get("workspace"));
  if (!ws.success) return "invalid";
  const path = "/w/" + ws.data + "/advanced";
  const { user, supabase } = await requireAccount(path);
  if (get("actor") !== user.id) return "denied";
  const action = get("operation");
  const id = get("record");
  const target = get("prerequisite");
  const title = get("title");
  if ([id, target].some((value) => value && !z.uuid().safeParse(value).success)) return "invalid";

  if (action === "save" || action === "use" || action === "remove") {
    if (action !== "remove" && (!title || title.length > 100)) return "invalid";
    const requestId = get("request");
    if (action === "use" && !z.uuid().safeParse(requestId).success) return "invalid";
    const { data, error } = await supabase.rpc("manage_workspace_template", {
      ws: ws.data, action, template_id: id || null, title: title || null, request_id: requestId || null,
    });
    if (error) return error.code === "42501" ? "denied" : ["22023","23505"].includes(error.code) ? "invalid" : "failed";
    revalidatePath(path);
    if (action === "use" && z.uuid().safeParse(data).success) {
      revalidatePath("/dashboard");
      redirect("/w/" + data);
    }
    return "saved";
  }

  if (!["depend", "unlink", "repeat", "stop"].includes(action) || !id) return "invalid";
  const start = get("start");
  const days = Number(get("days"));
  if (action === "repeat" && (!z.iso.date().safeParse(start).success || !Number.isInteger(days) || days < 1 || days > 365))
    return "invalid";
  const { error } = await supabase.rpc("manage_advanced_task", {
    ws: ws.data, action, task: id, prerequisite: target || null,
    days: action === "repeat" ? days : null, start_on: start || null,
  });
  if (error) return error.code === "42501" ? "denied" : error.code === "22023" ? "invalid" : "failed";
  revalidatePath(path);
  return "saved";
}
