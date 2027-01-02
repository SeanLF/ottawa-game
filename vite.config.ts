import { existsSync, realpathSync } from "node:fs";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin, type ProxyOptions } from "vite";
import { fewer, oneThree, splitting } from "./vite.chunks.ts";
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
const headers = { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" };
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
export default process.env.PUBLIC
  ? open
  : defineConfig({
      plugins: [react({ jsxImportSource: "@/base/jsx" }), tailwindcss(), always, oneThree, splitting],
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
      build: { target: "esnext", rolldownOptions: fewer, sourcemap: "hidden", emptyOutDir: false },
      optimizeDeps: {
        exclude: ["maplibre-gl", "@/base/jsx/jsx-runtime", "@/base/jsx/jsx-dev-runtime"],
        include: ["react/jsx-runtime", "react/jsx-dev-runtime", "earcut"],
      },
    });
