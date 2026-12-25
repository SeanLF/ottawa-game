import { existsSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";

/** The built page for others in the same home: HOME_AT=$(ipconfig getifaddr en0) npx vite preview --config vite.guest.ts. They play and read. Their page may say how fast it runs, nothing else. Notes, live changes and the log of this Mac stay out of reach, because the door trusts whoever calls it under this Mac's own name. */
const at = process.env.HOME_AT, back = process.env.BACK ?? "http://127.0.0.1:8318";
if (!at) throw new Error("HOME_AT says on which address the others find this Mac");
const READS = ["/tile", "/air", "/ride", "/bridges", "/stairs", "/under", "/through", "/names", "/kinds", "/walks", "/indoor", "/drives", "/buses", "/live", "/planes", "/weather", "/faces", "/face", "/news", "/models", "/frame"];
const reads: Plugin = { name: "only-reads", configurePreviewServer: (server) => { server.middlewares.use((req, res, next) => {
  const path = (req.url ?? "").split("?")[0], refuse = (code: number): void => { res.statusCode = code; res.end(); };
  if (req.method === "POST" && path === "/perf") next();
  else if (req.method !== "GET" && req.method !== "HEAD") refuse(405);
  else if (path.endsWith(".map") || /^\/(city|perf)(\/|$)/.test(path) || (path.startsWith("/assets/") && !existsSync(`${server.config.build.outDir}${path}`))) refuse(404);
  else next();
}); } };
export default defineConfig({
  plugins: [reads], cacheDir: ".vite-guest",
  preview: { host: at, port: Number(process.env.PORT ?? 8320), strictPort: true, allowedHosts: [".local"], proxy: Object.fromEntries([...READS, "/perf"].map((p) => [p, { target: back, changeOrigin: true }])) },
});
