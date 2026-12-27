import { appendFileSync, existsSync, readFileSync, statSync } from "node:fs";
import type { IncomingMessage } from "node:http";
import { defineConfig, type Plugin } from "vite";
import { z } from "zod";

/** The built page for others in the same home: HOME_AT=$(ipconfig getifaddr en0) npx vite preview --config vite.guest.ts. They play and read. Their page may say how fast it runs, nothing else. Notes, live changes and the log of this Mac stay out of reach, because the door trusts whoever calls it under this Mac's own name. */
const at = process.env.HOME_AT,
  back = process.env.BACK ?? "http://127.0.0.1:8318";
if (!at) throw new Error("HOME_AT says on which address the others find this Mac");
/** Safari runs a plain http page without its fast compilers. KEYS is a folder with home.crt and home.key for the name NAME_AT, which the router of the home has to know. */
const keys = process.env.KEYS,
  named = process.env.NAME_AT;
/** SCREEN is the address of mirror/mirror.ts. Then another screen that opens the page gets the picture from there; this Mac's own hidden browser still gets the page. */
const screen = process.env.SCREEN;
const READS = [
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
  "/faces",
  "/face",
  "/news",
  "/models",
  "/frame",
];
/** How fast the page runs on their machine. Only numbers and fixed words are kept, in a file of their own that ends at a size: whoever is in this Wi-Fi can send something. */
const number = z.number().finite(),
  spread = z.object({ mid: number, slow5: number, slow1: number.optional() }),
  speed = z.object({
    still: z.boolean(),
    browser: z.enum(["safari", "chromium"]),
    touch: z.boolean(),
    lean: z.boolean(),
    open: z.boolean(),
    programs: number,
    geometries: number,
    textures: number,
    script: z.record(z.string().regex(/^[a-z]{1,12}$/), z.tuple([number, number])),
    size: z.string().regex(/^\d{1,5}x\d{1,5}$/),
    sharp: number,
    x: number,
    y: number,
    fps: number,
    frame: spread,
    chip: spread.nullable(),
    calls: number,
    triangles: number,
    probe: z.record(z.string().regex(/^[a-z]{1,12}$/), z.tuple([number, number])).optional(),
    net: z.object({ files: number, mb: number, last: number, opened: number }).optional(),
  }),
  LOG = "../grow/cache/perf_guests.jsonl",
  FULL = 5e6,
  MOST = 20000,
  EVERY = 2000,
  last = new Map<string, number>();
const notes = async (req: IncomingMessage): Promise<number> => {
  const from = req.socket.remoteAddress ?? "",
    now = Date.now();
  if (
    now - (last.get(from) ?? 0) < EVERY ||
    last.size > 50 ||
    (statSync(LOG, { throwIfNoEntry: false })?.size ?? 0) > FULL
  )
    return 429;
  last.set(from, now);
  let body = "";
  for await (const part of req) {
    body += String(part);
    if (body.length > MOST) return 413;
  }
  const told = speed.safeParse(JSON.parse(body));
  if (!told.success) return 400;
  appendFileSync(LOG, `${JSON.stringify({ at: new Date(now).toISOString(), from, ...told.data })}\n`);
  return 204;
};
const reads: Plugin = {
  name: "only-reads",
  configurePreviewServer: (server) => {
    server.middlewares.use((req, res, next) => {
      const path = (req.url ?? "").split("?")[0],
        refuse = (code: number): void => {
          res.statusCode = code;
          res.end();
        };
      if (
        screen &&
        req.method === "GET" &&
        (path === "/" || path === "/index.html") &&
        !(req.socket.remoteAddress ?? "").endsWith(at)
      ) {
        res.setHeader("location", screen);
        res.setHeader("cache-control", "no-store");
        refuse(302);
      } else if (req.method === "POST" && path === "/perf")
        notes(req).then(refuse, () => {
          refuse(400);
        });
      else if (req.method !== "GET" && req.method !== "HEAD") refuse(405);
      else if (
        path.endsWith(".map") ||
        /^\/(city|perf)(\/|$)/.test(path) ||
        (path.startsWith("/assets/") && !existsSync(`${server.config.build.outDir}${path}`))
      )
        refuse(404);
      else next();
    });
  },
};
export default defineConfig({
  plugins: [reads],
  cacheDir: ".vite-guest",
  preview: {
    host: at,
    port: Number(process.env.PORT ?? 8320),
    strictPort: true,
    allowedHosts: [".local", ...(named ? [named] : [])],
    ...(keys ? { https: { cert: readFileSync(`${keys}/home.crt`), key: readFileSync(`${keys}/home.key`) } } : {}),
    proxy: Object.fromEntries(READS.map((p) => [p, { target: back, changeOrigin: true, xfwd: true }])),
  },
});
