import { defineConfig } from "vitest/config";
import "./src/support/env.js";

export default defineConfig({
  test: {
    include: ["src/unit/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary", "html"],
      reportsDirectory: "coverage",
      include: ["../packages/contracts/src/**/*.ts"]
    }
  }
});
