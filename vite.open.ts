import { readFileSync } from "node:fs";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type ProxyOptions } from "vite";
import { licences } from "./open/licences.ts";
import { fewer, oneThree, splitting } from "./vite.chunks.ts";

const jsxImportSource = (
    JSON.parse(readFileSync(new URL("tsconfig.json", import.meta.url), "utf8")) as {
      compilerOptions: { jsxImportSource?: string };
    }
  ).compilerOptions.jsxImportSource,
  own = jsxImportSource ? [`${jsxImportSource}/jsx-runtime`, `${jsxImportSource}/jsx-dev-runtime`] : [];
const headers = { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" };
const { page, worker } = licences();
const CITY = ["/air/", "/data/", "/face/", "/models/", "/privacy", "/tile/", "^/.*\\.glb\\.gz$"],
  site: ProxyOptions = {
    target: process.env.SITE ?? "https://ottawa.seanfloyd.dev",
    changeOrigin: true,
    configure: (proxy) => proxy.on("proxyReq", (request) => request.removeHeader("cookie")),
  };
export default defineConfig({
  plugins: [react({ jsxImportSource }), tailwindcss(), page, oneThree, splitting],
  worker: { plugins: worker },
  resolve: { tsconfigPaths: true },
  define: {
    __PUBLIC__: "true",
    __REPO__: JSON.stringify(process.env.REPO ?? ""),
  },
  cacheDir: ".vite/open",
  server: { host: "127.0.0.1", proxy: Object.fromEntries(CITY.map((path) => [path, site])) },
  preview: { host: "127.0.0.1", headers, proxy: {} },
  build: { target: "esnext", rolldownOptions: fewer, outDir: "dist-public", emptyOutDir: true },
  optimizeDeps: { exclude: ["maplibre-gl", ...own], include: ["react/jsx-runtime", "react/jsx-dev-runtime", "earcut"] },
});
