import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { homedir } from "node:os";
import { extname, join } from "node:path";
import { type BrowserType, chromium, type Page } from "playwright";
import { rolldown } from "rolldown";
import { addressOf } from "../../src/interface/hud/corner/map-coordinates.ts";
import type { Paced, Shot } from "./page.ts";

export const WORKSHOP = process.env.OTTAWA_WORKSHOP ?? join(homedir(), "Developer/ottawa-workshop"),
  CACHE = join(WORKSHOP, "corner-map");
const here = import.meta.dirname,
  LIBRARY = join(here, "../../node_modules/maplibre-gl/dist"),
  TILES = 8497,
  PLANET = "planet-20261227-ottawa",
  json = (file: string): unknown => JSON.parse(readFileSync(file, "utf8"));
const script = async (): Promise<string> => {
  const made = await rolldown({ input: join(here, "page.ts"), platform: "browser" }),
    { output } = await made.generate({ format: "esm", codeSplitting: false });
  return output[0].code;
};
const given = (): string => {
  const style = json(join(CACHE, "styles/ofm/liberty.json")) as Record<string, unknown>,
    marks = json(join(WORKSHOP, "grow/page/models/index.json")) as { name: string; r: number }[],
    largest = new Map<string, { name: string; r: number }>();
  for (const m of marks) if (m.r > (largest.get(m.name)?.r ?? 0)) largest.set(m.name, m);
  return JSON.stringify({
    frame: json(join(WORKSHOP, "grow/cache/city/frame.json")),
    marks: [...largest.values()],
    style: {
      ...style,
      sprite: undefined,
      glyphs: "/fonts/{fontstack}/{range}.pbf",
      sources: {
        openmaptiles: {
          type: "vector",
          tiles: [`http://127.0.0.1:${TILES}/${PLANET}/{z}/{x}/{y}.mvt`],
          maxzoom: 14,
        },
      },
    },
  });
};
const PAGE =
  '<!doctype html><link rel="icon" href="data:,"><link rel="stylesheet" href="/maplibre/maplibre-gl.css"><style>body{margin:0}</style><div id="map"></div><script type="module" src="/page.js"></script>';
const TYPES: Record<string, string> = { ".css": "text/css", ".mjs": "text/javascript", ".js": "text/javascript" };
const fileOf = (path: string): string => {
  if (path.startsWith("/fonts/")) return join(CACHE, "fonts/ofm", path.slice(7));
  if (path.startsWith("/lines/")) return join(WORKSHOP, "grow/page", addressOf(path.slice(7)));
  return join(LIBRARY, path.replace("/maplibre/", ""));
};
export const drawer = async (kind: BrowserType = chromium) => {
  const code = await script(),
    data = given(),
    made: Record<string, [type: string, body: string]> = {
      "/": ["text/html", PAGE],
      "/page.js": ["text/javascript", code],
      "/given.json": ["application/json", data],
    },
    server = createServer((from, to) => {
      const path = decodeURIComponent((from.url ?? "/").split("?")[0]),
        file = fileOf(path);
      if (made[path]) to.writeHead(200, { "content-type": made[path][0] }).end(made[path][1]);
      else if (!path.includes("..") && existsSync(file))
        to.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(
          readFileSync(file),
        );
      else to.writeHead(404).end();
    }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const tiles = spawn(
      join(CACHE, "bin/go-pmtiles"),
      ["serve", CACHE, `--port=${TILES}`, "--interface=127.0.0.1", "--cors=*", "-q"],
      { stdio: "ignore" },
    ),
    browser = await kind.launch({
      headless: true,
      ...(kind === chromium && {
        channel: "chromium",
        args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"],
      }),
    }),
    page: Page = await browser.newPage({ viewport: { width: 1000, height: 1000 } }),
    wrong: string[] = [];
  page.on("pageerror", (e) => wrong.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") wrong.push(m.text());
  });
  await page.goto(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`);
  await page
    .waitForFunction(() => "ours" in window, undefined, { timeout: 20000 })
    .catch(() => {
      throw new Error(wrong.join("\n") || "the drawing page did not start");
    });
  return {
    page,
    wrong,
    engine: async (shot: Shot): Promise<{ picture: Buffer; off: number }> => {
      const { picture, off } = await page.evaluate((s) => window.engine(s), shot);
      return { picture: Buffer.from(picture, "base64"), off };
    },
    ours: async (shot: Shot, times = 1): Promise<{ picture: Buffer; paced: Paced }> => {
      const { picture, paced } = await page.evaluate(([s, n]) => window.ours(s, n), [shot, times] as const);
      return { picture: Buffer.from(picture, "base64"), paced };
    },
    end: async (): Promise<void> => {
      await browser.close();
      tiles.kill();
      server.close();
    },
  };
};
