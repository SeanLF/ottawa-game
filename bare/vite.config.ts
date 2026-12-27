import { fileURLToPath } from "node:url";
import { defineConfig, mergeConfig } from "vite";
import base from "../vite.config.ts";

export default mergeConfig(base, defineConfig({ build: { outDir: "dist-bare", rollupOptions: { input: fileURLToPath(new URL("index.html", import.meta.url)) } } }));
