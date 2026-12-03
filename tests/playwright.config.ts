import { defineConfig, devices } from "@playwright/test";
import "./src/support/env.js";
import { assertTestDatabaseUrl } from "./src/support/test-database-url.js";

const baseURL = process.env.WEB_BASE_URL ?? "http://localhost:3000";
const testDatabaseURL = assertTestDatabaseUrl();
const inheritedEnv = Object.fromEntries(
  Object.entries(process.env).filter((entry): entry is [string, string] => typeof entry[1] === "string")
);

export default defineConfig({
  testDir: "./src/e2e",
  globalSetup: "./src/support/setup-test-db.mjs",
  outputDir: "./test-results/e2e",
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: [
    ["list"],
    ["junit", { outputFile: "test-results/junit/e2e.xml" }],
    ["html", { outputFolder: "playwright-report/e2e", open: "never" }]
  ],
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure"
  },
  webServer: [
    {
      command: "pnpm --filter @hotel/api dev",
      url: "http://127.0.0.1:4000/health/ready",
      reuseExistingServer: false,
      timeout: 120_000,
      env: { ...inheritedEnv, DATABASE_URL: testDatabaseURL, API_PORT: "4000" }
    },
    {
      command: "pnpm --filter @hotel/web dev",
      url: baseURL,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { ...inheritedEnv, API_ORIGIN: "http://127.0.0.1:4000" }
    }
  ],
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } }
  ]
});
