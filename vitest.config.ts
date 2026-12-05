import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Rules tests share one emulator, so run files one at a time.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
