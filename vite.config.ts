import { realpathSync } from "node:fs";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type ProxyOptions } from "vite";
const back = process.env.BACK ?? "http://127.0.0.1:8318", door = process.env.DOOR ?? "http://127.0.0.1:8319", port = Number(process.env.PORT ?? 8317);
const through = (target: string): ProxyOptions => ({ target, configure: (proxy) => { proxy.on("proxyRes", (from, _, to) => { from.on("close", () => { if (!from.complete) to.destroy(); }); }); } });
const proxy = Object.fromEntries(["/tile", "/air", "/ride", "/bridges", "/stairs", "/under", "/through", "/names", "/kinds", "/walks", "/indoor", "/drives", "/buses", "/live", "/planes", "/weather", "/perf", "/faces", "/face", "/news", "/models", "/frame"].map((p) => [p, through(p === "/indoor" ? (process.env.INDOOR ?? back) : p === "/planes" ? (process.env.PLANES ?? back) : back)]).concat([["/city", through(door)]]));
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { tsconfigPaths: true },
  cacheDir: ".vite",
  server: { host: "127.0.0.1", port, strictPort: true, fs: { allow: [".", realpathSync("node_modules")] }, proxy },
  preview: { host: "127.0.0.1", port, strictPort: true, proxy },
  build: { target: "esnext", sourcemap: "hidden" },
  optimizeDeps: { exclude: ["maplibre-gl"] },
});
