import { readFileSync } from "node:fs";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type ProxyOptions } from "vite";
import { licences } from "./open/licences.ts";

/** The runtime that puts the page into French, if tsconfig.json names one. It is ours: bundled as a dependency it would get its own copy of the words. */
const jsxImportSource = (
    JSON.parse(readFileSync(new URL("tsconfig.json", import.meta.url), "utf8")) as {
      compilerOptions: { jsxImportSource?: string };
    }
  ).compilerOptions.jsxImportSource,
  own = jsxImportSource ? [`${jsxImportSource}/jsx-runtime`, `${jsxImportSource}/jsx-dev-runtime`] : [];
/** The same two headers as in open/_headers: a page that is alone in its process gives its memory back when it is left. */
const headers = { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" };
const { page, worker } = licences();
const CITY = ["/air/", "/data/", "/face/", "/models/", "/privacy", "/tile/", "^/.*\\.glb\\.gz$"],
  site: ProxyOptions = {
    target: process.env.SITE ?? "https://ottawa.seanfloyd.dev",
    changeOrigin: true,
    configure: (proxy) => proxy.on("proxyReq", (request) => request.removeHeader("cookie")),
  };
export default defineConfig({
  plugins: [react({ jsxImportSource }), tailwindcss(), page],
  worker: { plugins: worker },
  resolve: { tsconfigPaths: true },
  define: {
    __PUBLIC__: "true",
    /** The address of the public code. Without one the page does not speak of it. */ __REPO__: JSON.stringify(
      process.env.REPO ?? "",
    ),
  },
  cacheDir: ".vite/open",
  server: { host: "127.0.0.1", proxy: Object.fromEntries(CITY.map((path) => [path, site])) },
  preview: { host: "127.0.0.1", headers, proxy: {} },
  build: { target: "esnext", outDir: "dist-public", emptyOutDir: true },
  optimizeDeps: { exclude: ["maplibre-gl", ...own], include: ["react/jsx-runtime", "react/jsx-dev-runtime", "earcut"] },
});
