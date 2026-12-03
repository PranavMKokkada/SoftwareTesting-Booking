import { defineConfig } from "@playwright/test";
import "./src/support/env.js";

const origin = process.env.APP_ORIGIN ?? "http://localhost:3000";

export default defineConfig({
  testDir: "./src",
  testMatch: "**/*.spec.ts",
  globalSetup: "./src/support/setup-test-db.mjs",
  outputDir: "./test-results/api",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [
    ["list"],
    ["junit", { outputFile: "test-results/junit/api.xml" }],
    ["html", { outputFolder: "playwright-report/api", open: "never" }]
  ],
  use: {
    baseURL: process.env.API_BASE_URL ?? "http://localhost:4000/api/v1",
    extraHTTPHeaders: { origin },
    trace: "on-first-retry",
    screenshot: "only-on-failure"
  }
});
