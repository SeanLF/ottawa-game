import { realpathSync } from "node:fs";
import { defineConfig } from "vite";
const back = "http://127.0.0.1:8318", port = Number(process.env.PORT ?? 8317);
export default defineConfig({
  server: { host: "127.0.0.1", port, strictPort: true, fs: { allow: [".", realpathSync("node_modules")] }, proxy: Object.fromEntries(["/tile", "/air", "/ride", "/rides", "/bridges", "/names", "/kinds", "/walks", "/perf", "/faces", "/face", "/news", "/models", "/frame"].map((p) => [p, back])) },
  build: { target: "esnext" },
  optimizeDeps: { exclude: ["maplibre-gl"] },
});
