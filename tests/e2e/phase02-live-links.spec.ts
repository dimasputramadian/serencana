import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

test.use({ baseURL: `http://localhost:${process.env.PLAYWRIGHT_PORT || "3123"}` });

function fixtureClient() {
  const env = Object.fromEntries(readFileSync(".env.local", "utf8").split(/\r?\n/)
    .filter((line) => /^[A-Z_][A-Z0-9_]*=/.test(line))
    .map((line) => { const i = line.indexOf("="); return [line.slice(0, i), line.slice(i + 1).trim().replace(/^"|"$/g, "")]; }));
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY || !env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("Development Supabase credentials required");
  return { admin: createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { autoRefreshToken: false, persistSession: false } }), anon: createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { autoRefreshToken: false, persistSession: false } }) };
}

async function removeFixture(admin: ReturnType<typeof fixtureClient>["admin"], id: string) {
  const profile = await admin.from("profiles").delete().eq("id", id);
  if (profile.error) throw new Error(`Fixture profile cleanup failed: ${profile.error.code ?? "unknown"}`);
  const user = await admin.auth.admin.deleteUser(id);
  if (user.error) throw new Error(`Fixture Auth cleanup failed: ${user.error.code ?? "unknown"}`);
}

test("email confirmation token activates the account once", async ({ page }) => {
  test.skip(process.env.PHASE02_LIVE_E2E !== "1", "Requires isolated Supabase development project");
  const { admin, anon } = fixtureClient();
  const email = `serencana-phase02-confirm-${randomUUID()}@example.com`;
  const password = `Phase02-${randomUUID()}-A1!`;
  const generated = await admin.auth.admin.generateLink({ type: "signup", email, password });
  if (generated.error || !generated.data.user) throw new Error(`Signup link generation failed: ${generated.error?.code ?? "unknown"}`);
  const id = generated.data.user.id;
  try {
    const before = await anon.auth.signInWithPassword({ email, password });
    expect(before.error).not.toBeNull();
    const token = generated.data.properties.hashed_token;
    await page.goto(`/auth/confirm?token_hash=${encodeURIComponent(token)}&type=email`);
    await expect(page).toHaveURL(/\/(onboarding|dashboard)(?:\?|$)/);
    const user = await admin.auth.admin.getUserById(id);
    expect(user.data.user?.email_confirmed_at).toBeTruthy();
    const after = await anon.auth.signInWithPassword({ email, password });
    expect(after.error).toBeNull();
    await page.goto(`/auth/confirm?token_hash=${encodeURIComponent(token)}&type=email`);
    await expect(page).toHaveURL(/\/verify-email\?error=invalid$/);
    await expect(page.getByRole("alert").filter({ hasText: "Tautan atau sesi tidak valid" })).toBeVisible();
  } finally { await removeFixture(admin, id); }
});

test("email confirmation continues to a pending invite after onboarding", async ({ page, context }) => {
  test.skip(process.env.PHASE02_LIVE_E2E !== "1", "Requires isolated Supabase development project");
  const { admin } = fixtureClient();
  const origin = `http://localhost:${process.env.PLAYWRIGHT_PORT || "3123"}`;
  const email = `serencana-phase02-invite-${randomUUID()}@example.com`;
  const password = `Phase02-${randomUUID()}-A1!`;
  const generated = await admin.auth.admin.generateLink({ type: "signup", email, password });
  if (generated.error || !generated.data.user) throw new Error(`Signup link generation failed: ${generated.error?.code ?? "unknown"}`);
  const id = generated.data.user.id;
  try {
    await context.addCookies([{ name: "serencana_auth_next", value: encodeURIComponent("/join/invite-token"), url: origin }]);
    const token = generated.data.properties.hashed_token;
    await page.goto(`/auth/confirm?token_hash=${encodeURIComponent(token)}&type=email`);
    await expect(page).toHaveURL(/\/onboarding\?next=%2Fjoin%2Finvite-token$/);
    expect((await context.cookies(origin)).some((cookie) => cookie.name === "serencana_auth_next")).toBe(false);
    for (const step of ["welcome", "profile", "language", "appearance", "finish"] as const) {
      await expect(page.locator('ol [aria-current="step"]')).toContainText({ welcome: "1.", profile: "2.", language: "3.", appearance: "4.", finish: "5." }[step]);
      if (step === "profile") await page.getByRole("textbox", { name: "Nama tampilan" }).fill("Invite Test");
      await page.locator("main form").first().getByRole("button", { name: "Lanjut", exact: true }).click();
    }
    await expect(page).toHaveURL(/\/join\/invite-token$/);
  } finally { await removeFixture(admin, id); }
});

test("recovery token changes password and cannot be reused", async ({ page }) => {
  test.skip(process.env.PHASE02_LIVE_E2E !== "1", "Requires isolated Supabase development project");
  const { admin, anon } = fixtureClient();
  const email = `serencana-phase02-recovery-${randomUUID()}@example.com`;
  const oldPassword = `Phase02-${randomUUID()}-A1!`;
  const newPassword = `Phase02-${randomUUID()}-B2!`;
  const created = await admin.auth.admin.createUser({ email, password: oldPassword, email_confirm: true });
  if (created.error || !created.data.user) throw new Error(`Recovery fixture creation failed: ${created.error?.code ?? "unknown"}`);
  const id = created.data.user.id;
  try {
    const generated = await admin.auth.admin.generateLink({ type: "recovery", email });
    if (generated.error) throw new Error(`Recovery link generation failed: ${generated.error.code ?? "unknown"}`);
    const token = generated.data.properties.hashed_token;
    await page.goto(`/reset-password?token_hash=${encodeURIComponent(token)}`);
    await page.locator('input[autocomplete="new-password"]').fill(newPassword);
    await page.getByRole("button", { name: "Atur ulang kata sandi", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Kata sandi diperbarui.");
    expect((await anon.auth.signInWithPassword({ email, password: oldPassword })).error).not.toBeNull();
    expect((await anon.auth.signInWithPassword({ email, password: newPassword })).error).toBeNull();
    await page.reload();
    await page.locator('input[autocomplete="new-password"]').fill(`Phase02-${randomUUID()}-C3!`);
    await page.getByRole("button", { name: "Atur ulang kata sandi", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: "tidak valid" })).toBeVisible();
  } finally { await removeFixture(admin, id); }
});

test("Google sign-in reaches the configured Google provider", async ({ page }) => {
  test.skip(process.env.PHASE02_LIVE_E2E !== "1", "Requires isolated Supabase development project");
  let googleRequest = false;
  await page.route("https://accounts.google.com/**", async (route) => { googleRequest = true; await route.abort(); });
  await page.goto("/login");
  await page.getByRole("button", { name: "Masuk dengan Google" }).click();
  try {
    await expect.poll(() => googleRequest, { timeout: 20_000 }).toBe(true);
  } catch (error) {
    console.log(JSON.stringify({ page: page.url(), alerts: await page.getByRole("alert").allTextContents() }));
    throw error;
  }
});
