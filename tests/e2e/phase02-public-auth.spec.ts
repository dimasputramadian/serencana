import { expect, test } from "@playwright/test";

test.describe("Phase 02 public authentication shell", () => {
  test("language switcher changes the visible copy and HTML language", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("combobox", { name: "Bahasa" }).selectOption("en");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  });
  test("English preference renders translated public and auth pages with correct HTML language", async ({ page, context }) => {
    await context.addCookies([{ name: "serencana_locale", value: "en", url: `http://127.0.0.1:${process.env.PLAYWRIGHT_PORT || "3123"}` }]);
    await page.goto("/login");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Forgot password?" })).toBeVisible();
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Many minds.");
  });

  test("offline fallback follows the saved English preference", async ({ page, context }) => {
    await context.addCookies([{ name: "serencana_locale", value: "en", url: `http://127.0.0.1:${process.env.PLAYWRIGHT_PORT || "3123"}` }]);
    await page.goto("/");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await context.setOffline(true);
    await page.goto("/unavailable-offline-page");
    await expect(page.getByRole("heading", { name: "You are offline" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
  test("saved account theme is applied before page interaction", async ({ page, context }) => {
    await context.addCookies([{ name: "serencana_theme", value: "light", url: `http://127.0.0.1:${process.env.PLAYWRIGHT_PORT || "3123"}` }]);
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });
  test("login offers functional destinations and password visibility", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Masuk" })).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    const password = page.locator('input[autocomplete="current-password"]');
    await expect(password).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Tampilkan kata sandi" }).click();
    await expect(password).toHaveAttribute("type", "text");
    await page.getByRole("link", { name: "Lupa kata sandi?" }).click();
    await expect(page.getByRole("heading", { name: "Lupa kata sandi" })).toBeVisible();
  });

  for (const width of [360, 390, 768, 1280, 1440]) {
    test(`auth form does not overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/register");
      await expect(page.getByRole("heading", { name: "Buat akun" })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    });
  }

  test("malicious callback destination never redirects outside the app", async ({ request }) => {
    const response = await request.get("/auth/callback?next=https://evil.example", { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    const destination = new URL(response.headers().location ?? "", response.url());
    expect(destination.hostname).toMatch(/^(localhost|127\.0\.0\.1)$/);
    expect(destination.pathname).toBe("/login");
  });
});
