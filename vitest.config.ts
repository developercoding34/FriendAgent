import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["tests/**/*.test.ts"],
    pool: "vmForks",
    poolOptions: {
      vmForks: {
        execArgv: ["--no-experimental-strip-types"],
      },
    },
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      include: ["src/**/*.ts"],
    },
  },
  resolve: {
    extensions: [".ts", ".js"],
  },
});
