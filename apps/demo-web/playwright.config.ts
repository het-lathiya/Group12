import { defineConfig, devices } from "@playwright/test";

// Smoke specs for demo-web (IMD-225). BASE_URL points at a running demo-web (the E2E workflow's
// demo-web job starts `next start` against the local stack and the MOCK API); otherwise `next dev`.
const baseURL = process.env.BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL, trace: "retain-on-failure", ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 }, contextOptions: { reducedMotion: "reduce" } },
  webServer: process.env.BASE_URL
    ? undefined
    : { command: "npm run dev", url: baseURL, reuseExistingServer: !process.env.CI, timeout: 120_000 },
});
