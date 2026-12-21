import { test, expect } from "@playwright/test";
test("mobile offline reload persists logistics edits only for the unlocked account", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.goto("/offline-check");
  await page.evaluate(async () => {
    const actor = crypto.randomUUID(),
      ws = crypto.randomUUID();
    document.cookie = "serencana_offline_actor=" + actor + "; Path=/";
    document.cookie = "serencana_locale=en; Path=/";
    document.cookie = "sb-fixture-auth-token=fixture; Path=/";
    localStorage.setItem("serencana.device.account", actor);
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open("serencana_v1_" + actor, 10);
      request.onupgradeneeded = () => {
        const db = request.result;
        const meta = db.createObjectStore("metadata", { keyPath: "key" });
        meta.createIndex("updatedAt", "updatedAt");
        const q = db.createObjectStore("outbox", { keyPath: "operationId" });
        for (const index of ["accountId", "workspaceId", "status", "createdAt"])
          q.createIndex(index, index);
        q.createIndex("[workspaceId+status]", ["workspaceId", "status"]);
        const view = {
          id: ws,
          name: "Test trip",
          enabled: ["logistics", "finance"],
          members: [
            {
              user_id: actor,
              id: crypto.randomUUID(),
              full_name: "Test",
              role: "member",
            },
          ],
          boards: [],
          items: [],
          archived: false,
          revision: 1,
        };
        meta.add({
          key: "download:" + ws,
          valueJson: JSON.stringify({
            view,
            confirmed: view,
            time: Date.now(),
          }),
        });
      };
      request.onsuccess = () => {
        request.result.close();
        resolve();
      };
      request.onerror = () => reject(request.error);
    });
  });
  await page.reload();
  await page.getByRole("button", { name: /Add item/ }).click();
  await page.getByLabel("Item", { exact: true }).fill("Tent");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(/Tent · 1/)).toBeVisible();
  await page.getByRole("checkbox").click();
  await expect(page.getByRole("checkbox")).toBeChecked();
  await expect(page.getByText(/1\/1 ready/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole("checkbox")).toBeChecked();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: /Record expense/ }).click();
  await page.getByLabel("Title", { exact: true }).fill("Water");
  await page.getByLabel("Amount (IDR)").fill("12345");
  await page.getByLabel("Category", { exact: true }).fill("Food");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/Provisional including pending/)).toContainText(
    "12.345",
  );
  await page.reload();
  await expect(page.getByText("Water", { exact: true })).toBeVisible();
  await expect(page.getByText(/Confirm received/)).toHaveCount(0);
  await page.evaluate(() =>
    localStorage.removeItem("serencana.device.account"),
  );
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByText("Test trip")).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Test trip")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "You are offline" }),
  ).toBeVisible();
});
