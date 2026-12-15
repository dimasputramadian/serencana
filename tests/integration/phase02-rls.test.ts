import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const env = Object.fromEntries(readFileSync(".env.local", "utf8").split(/\r?\n/)
  .filter((line) => /^[A-Z_][A-Z0-9_]*=/.test(line))
  .map((line) => { const split = line.indexOf("="); return [line.slice(0, split), line.slice(split + 1).trim().replace(/^"|"$/g, "")]; }));
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !anonKey || !serviceKey || serviceKey.includes("your-supabase")) throw new Error("Dedicated development Supabase URL, public key, and test-fixture service key are required.");

function client(key: string): SupabaseClient {
  return createClient(url!, key, { auth: { autoRefreshToken: false, persistSession: false } });
}
const admin = client(serviceKey);
const anonymous = client(anonKey);
const testUsers: string[] = [];
const suffix = randomUUID();
const password = `Phase02-${randomUUID()}-A1!`;
let idA = "";
let accountA: SupabaseClient;
let accountB: SupabaseClient;
let avatarPath = "";

describe("Phase 02 real development-project RLS", () => {
  beforeAll(async () => {
    for (const [index, name] of ["A", "B"].entries()) {
      const email = `serencana-phase02-${suffix}-${index}@example.com`;
      const { data, error } = await admin.auth.admin.createUser({
        email, password, email_confirm: true,
        user_metadata: { full_name: name, app_role: "super_admin" },
      });
      if (error || !data.user) throw new Error(`Synthetic account creation failed: ${error?.code ?? "unknown"}`);
      testUsers.push(data.user.id);
      if (index === 0) idA = data.user.id;
      const session = client(anonKey);
      const signed = await session.auth.signInWithPassword({ email, password });
      if (signed.error) throw new Error(`Synthetic sign-in failed: ${signed.error.code ?? "unknown"}`);
      if (index === 0) accountA = session; else accountB = session;
    }
  });

  afterAll(async () => {
    if (avatarPath) await admin.storage.from("avatars").remove([avatarPath]);
    for (const id of testUsers) {
      // These synthetic rows were created only by this suite. Clear the profile
      // before auth.users because the production schema intentionally RESTRICTs deletion.
      const profile = await admin.from("profiles").delete().eq("id", id);
      if (profile.error) throw new Error(`Synthetic profile cleanup failed: ${profile.error.code ?? "unknown"}`);
      const user = await admin.auth.admin.deleteUser(id);
      if (user.error) throw new Error(`Synthetic Auth cleanup failed: ${user.error.code ?? "unknown"}`);
    }
  });

  it("creates exactly one least-privilege profile and preferences for each Auth user", async () => {
    const own = await accountA.from("profiles").select("id,app_role,full_name").eq("id", idA).single();
    expect(own.error).toBeNull();
    expect(own.data?.app_role).toBe("user");
    expect(own.data?.full_name).toBe("A");
    const preferences = await accountA.from("user_preferences").select("user_id,locale,theme,timezone,onboarding_step").eq("user_id", idA);
    expect(preferences.error).toBeNull();
    expect(preferences.data).toHaveLength(1);
    expect(preferences.data?.[0]).toMatchObject({ locale: "id", theme: "system", timezone: "Asia/Jakarta", onboarding_step: "welcome" });
  });

  it("denies anonymous and cross-account profile reads and writes", async () => {
    const anon = await anonymous.from("profiles").select("id").eq("id", idA);
    expect(anon.error || anon.data?.length === 0).toBeTruthy();
    const crossRead = await accountB.from("profiles").select("id").eq("id", idA);
    expect(crossRead.data).toHaveLength(0);
    const crossWrite = await accountB.from("profiles").update({ full_name: "Tampered" }).eq("id", idA).select("id");
    expect(crossWrite.error || crossWrite.data?.length === 0).toBeTruthy();
    const own = await accountA.from("profiles").update({ full_name: "Updated A" }).eq("id", idA).select("full_name").single();
    expect(own.error).toBeNull();
    expect(own.data?.full_name).toBe("Updated A");
  });

  it("rejects direct role escalation despite malicious signup metadata", async () => {
    const attempt = await accountA.from("profiles").update({ app_role: "super_admin" }).eq("id", idA);
    expect(attempt.error).not.toBeNull();
    const after = await accountA.from("profiles").select("app_role").eq("id", idA).single();
    expect(after.data?.app_role).toBe("user");
  });

  it("isolates preferences and allows the owner to update safe fields", async () => {
    const cross = await accountB.from("user_preferences").select("user_id").eq("user_id", idA);
    expect(cross.data).toHaveLength(0);
    const write = await accountB.from("user_preferences").update({ theme: "dark" }).eq("user_id", idA).select("user_id");
    expect(write.error || write.data?.length === 0).toBeTruthy();
    const own = await accountA.from("user_preferences").update({ locale: "en", theme: "light", timezone: "Europe/Amsterdam" }).eq("user_id", idA).select("locale,theme,timezone").single();
    expect(own.error).toBeNull();
    expect(own.data).toMatchObject({ locale: "en", theme: "light", timezone: "Europe/Amsterdam" });
  });

  it("keeps avatar objects private and rejects cross-user paths and unsafe types", async () => {
    avatarPath = `${idA}/${randomUUID()}.png`;
    const png = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRfkAAAAASUVORK5CYII=", "base64"));
    const own = await accountA.storage.from("avatars").upload(avatarPath, png, { contentType: "image/png", upsert: false });
    expect(own.error).toBeNull();
    const crossRead = await accountB.storage.from("avatars").download(avatarPath);
    expect(crossRead.error).not.toBeNull();
    const crossWrite = await accountB.storage.from("avatars").upload(`${idA}/${randomUUID()}.png`, png, { contentType: "image/png" });
    expect(crossWrite.error).not.toBeNull();
    const unsafe = await accountA.storage.from("avatars").upload(`${idA}/${randomUUID()}.svg`, new TextEncoder().encode("<svg/>"), { contentType: "image/svg+xml" });
    expect(unsafe.error).not.toBeNull();
  });
});
