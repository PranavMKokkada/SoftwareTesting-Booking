import { defineConfig } from "vitest/config";
import "./src/support/env.js";

export default defineConfig({
  test: {
    include: ["src/integration/**/*.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    pool: "forks",
    maxWorkers: 1,
    minWorkers: 1
  }
});
