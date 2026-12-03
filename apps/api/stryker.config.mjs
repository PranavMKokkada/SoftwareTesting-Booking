export default {
  mutate: ["src/domain.ts"],
  plugins: ["@stryker-mutator/vitest-runner"],
  testRunner: "vitest",
  coverageAnalysis: "perTest",
  reporters: ["clear-text", "html"],
  vitest: {
    related: true
  }
};
