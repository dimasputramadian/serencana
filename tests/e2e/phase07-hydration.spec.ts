import { test, expect } from "@playwright/test";

test("login and locale controls wait for hydration", async ({ page }) => {
  let release!: () => void;
  const scripts = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await scripts;
    await route.continue();
  });
  const email = page.getByLabel("Email");
  const submit = page.getByRole("button", { name: "Masuk", exact: true });
  const locale = page.getByRole("combobox", { name: "Bahasa" });
  try {
    await page.goto("/login", { waitUntil: "commit" });
    for (const control of [email, submit, locale])
      await expect(control).toBeDisabled();
  } finally {
    release();
  }
  for (const control of [email, locale])
    await expect(control).toBeEnabled({ timeout: 60000 });
});
