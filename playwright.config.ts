import { defineConfig, devices } from "@playwright/test";

// Dedicated E2E port. Kept away from the common 3000 development port so the
// suite does not contend with an unrelated local dev server. Override with
// PLAYWRIGHT_PORT when another service needs this port.
const DEFAULT_E2E_PORT = 3123;
const configuredPort = process.env.PLAYWRIGHT_PORT?.trim() || String(DEFAULT_E2E_PORT);
const e2ePort = Number(configuredPort);

if (!Number.isInteger(e2ePort) || e2ePort < 1 || e2ePort > 65535) {
  throw new Error(
    `PLAYWRIGHT_PORT must be an integer between 1 and 65535, received "${configuredPort}".`,
  );
}

const baseURL = `http://127.0.0.1:${e2ePort}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port ${e2ePort}`,
    url: `${baseURL}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
