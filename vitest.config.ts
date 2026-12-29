import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

const provider = playwright({
  launchOptions: { channel: "chromium", args: ["--use-angle=metal", "--enable-unsafe-webgpu"] },
});

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    watch: false,
    projects: [
      {
        extends: true,
        test: {
          name: "gpu",
          include: ["src/**/*.gpu.ts"],
          isolate: false,
          maxWorkers: 1,
          browser: {
            enabled: true,
            headless: true,
            provider,
            instances: [{ browser: "chromium" }],
          },
          testTimeout: 30000,
          hookTimeout: 30000,
        },
      },
    ],
  },
});
