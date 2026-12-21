"use server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export async function eraseAccount(expected: string, confirmation: string) {
  const client = await createSupabaseServerClient();
  if (!client || typeof confirmation !== "string") return "error";
  const {
    data: { user },
    error,
  } = await client.auth.getUser();
  if (
    error ||
    !user ||
    user.id !== expected ||
    user.email?.toLowerCase() !== confirmation.trim().toLowerCase()
  )
    return "denied";
  const admin = createSupabaseAdminClient();
  const result = await client.rpc("erase_account", {
    expected: user.id,
    confirmation,
  });
  if (result.error) return result.error.code === "23514" ? "blocked" : "denied";
  // Only the verified identity from getUser may reach privileged cleanup.
  // A durable job remains pending if a provider call is interrupted.
  try {
    const bucket = admin.storage.from("avatars");
    for (let batch = 0; batch < 10; batch++) {
      const { data, error } = await bucket.list(user.id, { limit: 100 });
      if (error || !data) return "pending";
      if (!data.length) break;
      if (
        data.some((f) => !f.id || f.name.includes("/") || f.name.includes(".."))
      )
        return "pending";
      if (
        (await bucket.remove(data.map((f) => user.id + "/" + f.name))).error ||
        batch === 9
      )
        return "pending";
    }
    if ((await admin.auth.admin.deleteUser(user.id, true)).error)
      return "pending";
    const done = await admin
      .from("account_erasure_jobs")
      .update({ completed_at: new Date().toISOString() })
      .eq("user_id", user.id);
    return done.error ? "pending" : "done";
  } catch {
    return "pending";
  }
}
