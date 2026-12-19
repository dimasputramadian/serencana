import { test, expect } from "@playwright/test";
import { readdirSync } from "node:fs";
import path from "node:path";

// Browser component check against the built CSS, without a public fixture route.
test.use({ hasTouch: true });
test("board handles support keyboard, mouse and touch on narrow and wide screens", async ({
  page,
  context,
}) => {
  const { build } = await import("vite");
  const result = await build({
    configFile: false,
    logLevel: "error",
    resolve: { alias: { "@": path.resolve("src") } },
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    build: {
      write: false,
      lib: {
        entry: path.resolve("tests/e2e/fixtures/lanes.tsx"),
        name: "Fixture",
        formats: ["iife"],
      },
    },
  });
  if (!Array.isArray(result)) throw Error("Expected library bundle");
  await page.setContent(
    '<main id="board" class="grid grid-cols-1"></main><output></output>',
  );
  for (const file of readdirSync(".next/static/chunks").filter((x) =>
    x.endsWith(".css"),
  )) {
    await page.addStyleTag({ path: path.join(".next/static/chunks", file) });
  }
  await page.addScriptTag({ content: result[0]!.output[0].code });
  const grip = page.getByRole("button", { name: "Drag Tent" });
  const output = page.locator("output");
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(grip).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  // Let the last resize finish before the keyboard sensor subscribes to resize cancellation.
  await page.evaluate(() => new Promise<void>(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await grip.focus();
  await page.keyboard.press("Space");
  await expect(grip).toHaveAttribute("aria-pressed", "true");
  // dnd-kit installs keydown after activation and measures its drop targets asynchronously.
  await expect(page.getByRole("status").filter({ hasText: "Move Tent" })).toBeAttached();
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => resolve())));
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("status").filter({ hasText: "Move Done" }),
  ).toBeAttached();
  await page.keyboard.press("Space");
  await expect(output).toContainText('"columnId":"c1"');
  await expect(page.getByText("Tent",{exact:true})).toHaveCount(1);
  const start = await grip.boundingBox();
  const target = await page
    .getByText("Review", { exact: false })
    .first()
    .boundingBox();
  if (!start || !target) throw Error("Missing drag targets");
  const x = start.x + 20,
    y = start.y + 20;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(target.x + 160, y, { steps: 12 });
  await page.mouse.up();
  await expect(output).toContainText('"columnId":"c2"');
  await expect(page.getByText("Tent", { exact: true })).toHaveCount(1);
  const session = await context.newCDPSession(page);
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  await expect(page.getByText("Tent", { exact: true })).toHaveCount(2);
  await session.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: x + 300, y }],
  });
  await expect(
    page.getByRole("status").filter({ hasText: "Move Done" }),
  ).toBeAttached();
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(output).toContainText('"columnId":"c1"');
});
