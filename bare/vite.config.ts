import { fileURLToPath } from "node:url";
import { defineConfig, mergeConfig } from "vite";
import base from "../vite.config.ts";

export default mergeConfig(
  base,
  defineConfig({
    build: {
      outDir: "dist-bare",
      rollupOptions: {
        input: ["index.html", "market.html"].map((page) => fileURLToPath(new URL(page, import.meta.url))),
      },
    },
  }),
);
