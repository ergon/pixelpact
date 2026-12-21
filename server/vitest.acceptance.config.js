import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["acceptance/cases/**/*.test.js"],
    globalSetup: ["acceptance/lib/image.js"],
    // Each case has its own container on a free port, so the cases can run in parallel.
    // Each container needs about 200MB for chromium.
    pool: "forks",
    maxWorkers: 4,
    // A cold `build-image` has to fit in globalSetup.
    hookTimeout: 600_000,
    testTimeout: 120_000,
  },
});
