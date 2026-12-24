import { realpathSync } from "node:fs";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
const back = process.env.BACK ?? "http://127.0.0.1:8318", port = Number(process.env.PORT ?? 8317);
const proxy = Object.fromEntries(["/tile", "/air", "/ride", "/bridges", "/names", "/kinds", "/walks", "/indoor", "/drives", "/buses", "/live", "/weather", "/perf", "/faces", "/face", "/news", "/models", "/frame"].map((p) => [p, back]));
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { tsconfigPaths: true },
  server: { host: "127.0.0.1", port, strictPort: true, fs: { allow: [".", realpathSync("node_modules")] }, proxy },
  preview: { host: "127.0.0.1", port, strictPort: true, proxy },
  build: { target: "esnext" },
  optimizeDeps: { exclude: ["maplibre-gl"] },
});
