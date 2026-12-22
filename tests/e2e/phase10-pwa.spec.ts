import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("install metadata, safe caching and navigation baseline", async ({
  page,
  request,
  context,
}) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.display).toBe("standalone");
  for (const size of [192, 512]) {
    const icon = manifest.icons.find(
      (x: { sizes: string }) => x.sizes === size + "x" + size,
    );
    const bytes = await (await request.get(icon.src)).body();
    expect(bytes.readUInt32BE(16)).toBe(size);
    expect(bytes.readUInt32BE(20)).toBe(size);
  }
  await page.goto("/");
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.goto("/login");
  await expect(page.getByLabel("Email")).toBeEnabled();
  const metrics = await page.evaluate(() => {
    const n = performance.getEntriesByType(
      "navigation",
    )[0] as PerformanceNavigationTiming;
    return {
      domReady: Math.round(n.domContentLoadedEventEnd),
      transfer: n.transferSize,
      scripts: performance
        .getEntriesByType("resource")
        .filter((x) => x.name.includes(".js")).length,
    };
  });
  console.info("Login cold browser baseline", metrics);
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 810 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const report = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      report.violations
        .filter((v) => ["critical", "serious"].includes(v.impact ?? ""))
        .map((v) => v.id),
    ).toEqual([]);
  }
  await page.evaluate(async () => {
    await Promise.all([
      fetch("/api/account/export"),
      fetch("/icons/icon-192.png?token=synthetic"),
    ]);
  });
  const paths = await page.evaluate(async () => {
    const all = await Promise.all(
      (await caches.keys()).map(async (k) => (await caches.open(k)).keys()),
    );
    return all
      .flat()
      .map((x) => new URL(x.url).pathname + new URL(x.url).search);
  });
  expect(
    paths.filter((x) => x.includes("?") || /^\/(api|login|w|auth)\b/.test(x)),
  ).toEqual([]);
  await context.setOffline(true);
  await page.goto("/offline-test");
  await expect(page.locator("main")).toBeVisible();
});
