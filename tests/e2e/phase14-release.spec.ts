import { expect, test } from "@playwright/test";

test("links to the privacy notice and keeps it usable at a 320px viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  const response = await page.goto("/");
  expect(response?.headers()["x-content-type-options"]).toBe("nosniff");
  await page.getByRole("link", { name: "Privasi", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Privasi" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(pageErrors).toEqual([]);
});

test("rejects unauthenticated push jobs and prevents response caching", async ({ request }) => {
  const response = await request.post("/api/cron/notifications");
  expect(response.status()).toBe(401);
  expect(response.headers()["cache-control"]).toBe("private, no-store");
});
