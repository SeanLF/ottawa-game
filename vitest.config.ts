import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import app from "./vite.config.ts";

const provider = playwright({
  launchOptions: { channel: "chromium", args: ["--use-angle=metal", "--enable-unsafe-webgpu"] },
});

export default defineConfig({
  resolve: { tsconfigPaths: true },
  server: { proxy: app.server?.proxy },
  test: {
    watch: false,
    projects: [
      {
        extends: true,
        test: {
          name: "gpu",
          include: ["src/**/*.gpu.ts"],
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
