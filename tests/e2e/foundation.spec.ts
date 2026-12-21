import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 740 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1280", width: 1280, height: 800 },
  { name: "desktop-1440", width: 1440, height: 900 },
];

test.describe("Phase 01 Foundation Smoke & Verification", () => {
  test("health endpoint returns 200 OK JSON", async ({ request }) => {
    const response = await request.get("/api/health");
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.status).toBe("ok");
    expect(body.phase).toBe("01-foundation");
  });

  test("landing page renders Warm Dark Editorial identity without console errors", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(msg.text());
      }
    });

    await page.goto("/");
    await expect(
      page.getByRole("heading", { level: 1 }),
    ).toContainText("Banyak kepala.");
    await expect(
      page.getByText("Ruang Kerja Kolaboratif"),
    ).toBeVisible();
    await expect(
      page.getByText("Kolaborasi Offline"),
    ).toBeVisible();

    await expect(page.getByRole("button", { name: "Tema Gelap" })).toHaveAttribute("aria-pressed", "true");
    expect(errors).toEqual([]);

    // Theme switching works without hydration mismatch
    await page.getByRole("button", { name: "Tema Terang" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#F5F1E8");
    await page.getByRole("button", { name: "Tema Gelap" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#1B1F2B");
    await page.getByRole("button", { name: "Tema Sistem" }).click();
    await expect(page.getByRole("button", { name: "Tema Sistem" })).toHaveAttribute("aria-pressed", "true");
    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.reload();
    await expect(page.getByRole("button", { name: "Tema Sistem" })).toHaveAttribute("aria-pressed", "true");

    // IndexedDB is available in browser context
    const hasIndexedDb = await page.evaluate(
      () => typeof window.indexedDB !== "undefined",
    );
    expect(hasIndexedDb).toBe(true);

    expect(errors).toEqual([]);
  });

  test("accessibility audit passes on landing page", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Lewati ke konten utama" })).toBeFocused();
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  for (const vp of VIEWPORTS) {
    test(`no unintended horizontal overflow at ${vp.name}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
      if (vp.name === "mobile-390" || vp.name === "desktop-1280") {
        await page.screenshot({ path: testInfo.outputPath(`${vp.name}.png`), fullPage: true });
      }
    });
  }

  test("manifest and offline fallback asset are reachable", async ({
    request,
  }) => {
    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    const offlineRes = await request.get("/offline/index.html");
    expect(offlineRes.status()).toBe(200);
  });

  test("service worker serves only the generic fallback while offline", async ({ page, context }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Tema Gelap" })).toHaveAttribute("aria-pressed", "true");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await context.setOffline(true);
    await page.goto("/unavailable-offline-page");
    await expect(page.getByRole("heading", { name: "Anda sedang offline" })).toBeVisible();
    const cachedPaths = await page.evaluate(async () => {
      const requests = await Promise.all(
        (await caches.keys()).map(async (key) => (await caches.open(key)).keys()),
      );
      return requests.flat().map((request) => new URL(request.url).pathname);
    });
    expect(cachedPaths).not.toContain("/");
    expect(cachedPaths.every((path) => path.startsWith("/_next/static/") || path.startsWith("/icons/") || path === "/offline/index.html" || path === "/offline/workspace.js")).toBe(true);
  });
});
