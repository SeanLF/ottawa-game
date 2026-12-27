import { existsSync, realpathSync } from "node:fs";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin, type ProxyOptions } from "vite";
import open from "./vite.open.ts";
const back = process.env.BACK ?? "http://127.0.0.1:8318",
  door = process.env.DOOR ?? "http://127.0.0.1:8319",
  port = Number(process.env.PORT ?? 8317),
  also = process.env.ALSO;
const through = (target: string): ProxyOptions => ({
  target,
  configure: (proxy) => {
    proxy.on("proxyRes", (from, _, to) => {
      from.on("close", () => {
        if (!from.complete) to.destroy();
      });
    });
  },
});
const proxy = Object.fromEntries(
  [
    "/tile",
    "/air",
    "/ride",
    "/bridges",
    "/stairs",
    "/under",
    "/through",
    "/names",
    "/kinds",
    "/walks",
    "/indoor",
    "/drives",
    "/buses",
    "/live",
    "/planes",
    "/weather",
    "/perf",
    "/faces",
    "/face",
    "/news",
    "/models",
    "/frame",
  ]
    .map((p) => [
      p,
      through(p === "/indoor" ? (process.env.INDOOR ?? back) : p === "/planes" ? (process.env.PLANES ?? back) : back),
    ])
    .concat([["/city", through(door)]]),
);
/** They make the page cross-origin isolated, and Safari then ends its process when it is left instead of keeping it for 30 minutes. See renew in src/shell/move.ts. */
const headers = { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" };
/** The preview server's own `headers` are left out of a "not modified" answer, and Safari then blocks every worker that comes from its cache. hop.html goes without them: a step from an isolated page to one that is not, and back, is what gives the tab a new process under one name. Only under the https name: over plain http Safari asks him before each of these steps. */
const always: Plugin = {
  name: "headers-always",
  configureServer: (server) => {
    server.middlewares.use((_, res, next) => {
      for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);
      next();
    });
  },
  configurePreviewServer: (server) => {
    server.middlewares.use((req, res, next) => {
      if (req.url?.startsWith("/assets/") && !existsSync(`${server.config.build.outDir}${req.url.split("?")[0]}`)) {
        res.statusCode = 404;
        res.end();
        return;
      }
      if (also && req.headers.host?.split(":")[0] === also && !req.url?.startsWith("/hop.html"))
        for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);
      next();
    });
  },
};
/** PUBLIC=1 builds the page for everybody into dist-public. */
export default process.env.PUBLIC
  ? open
  : defineConfig({
      plugins: [react({ jsxImportSource: "@/jsx" }), tailwindcss(), always],
      resolve: { tsconfigPaths: true },
      cacheDir: ".vite",
      server: {
        host: "127.0.0.1",
        port,
        strictPort: true,
        headers,
        fs: { allow: [".", realpathSync("node_modules")] },
        proxy,
      },
      preview: { host: "127.0.0.1", port, strictPort: true, allowedHosts: also ? [also] : [], headers: {}, proxy },
      build: { target: "esnext", sourcemap: "hidden", emptyOutDir: false },
      /** The jsx runtime is ours: bundled as a dependency it would get its own copy of the words, always in English. */
      optimizeDeps: {
        exclude: ["maplibre-gl", "@/jsx/jsx-runtime", "@/jsx/jsx-dev-runtime"],
        include: ["react/jsx-runtime", "react/jsx-dev-runtime", "earcut"],
      },
    });
