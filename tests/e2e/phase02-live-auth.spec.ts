import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

test.use({ baseURL: `http://localhost:${process.env.PLAYWRIGHT_PORT || "3123"}` });

test("real email login, onboarding, profile, and logout", async ({ page }) => {
  test.skip(process.env.PHASE02_LIVE_E2E !== "1", "Requires an isolated Supabase development project");
  const env = Object.fromEntries(readFileSync(".env.local", "utf8").split(/\r?\n/)
    .filter((line) => /^[A-Z_][A-Z0-9_]*=/.test(line))
    .map((line) => { const i = line.indexOf("="); return [line.slice(0, i), line.slice(i + 1).trim().replace(/^"|"$/g, "")]; }));
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("Development Supabase fixture credentials required");
  const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { autoRefreshToken: false, persistSession: false } });
  const email = `serencana-phase02-browser-${randomUUID()}@example.com`;
  const password = `Phase02-${randomUUID()}-A1!`;
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: "Browser Test" } });
  if (created.error || !created.data.user) throw new Error(`Fixture creation failed: ${created.error?.code ?? "unknown"}`);
  const id = created.data.user.id;
  try {
    const responses: string[] = [];
    page.on("response", (response) => {
      const url = new URL(response.url());
      if (["/auth/v1/token", "/auth/settle", "/dashboard", "/login"].includes(url.pathname)) responses.push(`${url.pathname}:${response.status()}`);
    });
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.locator('input[autocomplete="current-password"]').fill(password);
    await page.getByRole("button", { name: "Masuk", exact: true }).click();
    try { await expect(page).toHaveURL(/\/(onboarding|dashboard)(?:\?|$)/); }
    catch (error) { console.log(JSON.stringify({ responses, page: new URL(page.url()).pathname, alerts: await page.getByRole("alert").allTextContents() })); throw error; }
    await page.goto("/onboarding");
    for (const step of ["welcome", "profile", "language", "appearance", "finish"] as const) {
      await expect(page.locator('ol [aria-current="step"]')).toContainText({ welcome: "1.", profile: "2.", language: "3.", appearance: "4.", finish: "5." }[step]);
      if (step === "profile") await page.getByRole("textbox", { name: "Nama tampilan" }).fill("Browser Updated");
      await page.locator("main form").first().getByRole("button", { name: step === "finish" ? "Lanjut ke dashboard" : "Lanjut", exact: true }).click();
    }
    await expect(page).toHaveURL(/\/dashboard(?:\?|$)/);
    await page.goto("/profile");
    await expect(page.getByRole("textbox", { name: "Nama tampilan" })).toHaveValue("Browser Updated");
    await page.getByRole("button", { name: "Keluar" }).click();
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
    await page.goto("/profile");
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
  } finally {
    const profile = await admin.from("profiles").delete().eq("id", id);
    if (profile.error) throw new Error(`Fixture profile cleanup failed: ${profile.error.code ?? "unknown"}`);
    const user = await admin.auth.admin.deleteUser(id);
    if (user.error) throw new Error(`Fixture Auth cleanup failed: ${user.error.code ?? "unknown"}`);
  }
});
