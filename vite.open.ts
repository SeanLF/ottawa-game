import { readFileSync } from "node:fs";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/** The one setting: where the public code lives. It comes from REPO, or from "repository" in package.json. */
const repo = process.env.REPO ?? (JSON.parse(readFileSync(new URL("package.json", import.meta.url), "utf8")) as { repository?: string }).repository ?? "";
/** The same two headers as in open/_headers: a page that is alone in its process gives its memory back when it is left. */
const headers = { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" };
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { tsconfigPaths: true },
  define: { __PUBLIC__: "true", __REPO__: JSON.stringify(repo) },
  cacheDir: ".vite/open",
  server: { host: "127.0.0.1", headers },
  preview: { host: "127.0.0.1", headers },
  build: { target: "esnext", outDir: "dist-public", emptyOutDir: true },
  optimizeDeps: { exclude: ["maplibre-gl"] },
});
