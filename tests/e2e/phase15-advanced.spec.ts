import { expect, test } from "@playwright/test";

test("requires a session for the advanced workspace and private OCR route", async ({ page, request }) => {
  const workspaceId = "b685adfa-ea9d-4d4a-b65e-caef2238eab1";
  await page.goto("/w/" + workspaceId + "/advanced");
  await expect(page).toHaveURL(/\/login\?/);
  const response = await request.post("/api/receipt-ocr/" + workspaceId);
  expect([401, 503]).toContain(response.status());
  expect(response.headers()["cache-control"]).toBe("private, no-store");
});
