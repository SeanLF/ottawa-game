/** The city's data for the page: finished files, and three live feeds. Nothing is computed here. */
import { appendFileSync, readdirSync, readFileSync, renameSync, statSync, watchFile } from "node:fs";
import { createServer, type ServerResponse } from "node:http";
import { join } from "node:path";
import compression from "compression";
import sirv, { type RequestHandler } from "sirv";
import type { Live } from "../core/calendar";
import type { Frame } from "../core/frame";
import { afar } from "./afar.ts";
import { buses, FEED as BUSES } from "./buses.ts";
import { onair } from "./onair.ts";
import { dayFor } from "./days.ts";
import { placed } from "./place.ts";
import { Away, FEED as PLANES, planes } from "./planes.ts";
import { weather } from "./weather.ts";

const [grow = "", page = "", port = "8318"] = process.argv.slice(2);
if (!grow || !page) throw new Error("usage: node serve.ts <folder of the data> <index.html of the built page> [port]");
const CACHE = join(grow, "cache"),
  CITY = join(CACHE, "city"),
  PERF = join(CACHE, "perf.jsonl"),
  FULL = 5e6,
  MOST = 20000,
  WEATHER = 600e3,
  WEATHER_AGAIN = 60e3,
  HERE = 10000;
const get = async (url: string, wait = 8000): Promise<unknown> => {
  const r = await fetch(url, { headers: { "user-agent": "map-sketch/1.0" }, signal: AbortSignal.timeout(wait) });
  if (!r.ok) throw new Away(r.status, Number(r.headers.get("retry-after")) || 0);
  return r.json();
};
const files = (dir: string, extensions: string[] = []): RequestHandler =>
  sirv(dir, {
    dev: true,
    etag: true,
    extensions,
    setHeaders: (to) => {
      to.setHeader("cache-control", "no-cache");
    },
  });
const city = files(CITY, ["json"]),
  cache = files(CACHE),
  models = files(join(grow, "page/models")),
  rides = files(join(grow, "rides"), ["json"]),
  faces = files(join(CACHE, "faces"));
const read = <T>(name: string): T => JSON.parse(readFileSync(join(CITY, name), "utf8")) as T,
  place = placed(read<Frame>("frame.json"));
const packed = compression({
  level: 5,
  filter: (from, to) =>
    afar(from.headers) && (compression.filter(from, to) || /\.(bin|bones|pose)$/.test(from.url ?? "")),
}) as unknown as RequestHandler;
const say = (to: ServerResponse, body: unknown, code = 200) => {
  to.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(body));
};
const held = { until: 0, sky: null as Live | null, going: null as Promise<void> | null };
const sky = async (): Promise<Live | null> => {
  if (Date.now() > held.until)
    held.going ??= weather((u) => get(u, 20000))
      .then(
        (w) => {
          held.sky = w;
          held.until = Date.now() + WEATHER;
        },
        (e: unknown) => {
          console.log("weather", String(e).slice(0, 160));
          held.until = Date.now() + WEATHER_AGAIN;
        },
      )
      .finally(() => {
        held.going = null;
      });
  await held.going;
  return held.sky;
};
const feeds: Record<string, () => Promise<unknown>> = {
  "/weather": sky,
  "/live": buses(() => get(BUSES), place),
  "/planes": planes(() => get(PLANES), place),
};
const air = onair();
const ears = new Set<ServerResponse>(),
  told = () => `event: build\ndata: ${Math.floor(statSync(page, { throwIfNoEntry: false })?.mtimeMs ?? 0)}\n\n`;
watchFile(page, { interval: 1000 }, (now, old) => {
  if (now.mtimeMs !== old.mtimeMs)
    setTimeout(() => {
      for (const ear of ears) ear.write(told());
    }, 500);
});
setInterval(() => {
  for (const ear of ears) ear.write(": here\n\n");
}, HERE);
/** Where the file of an address lies. */
const ways: [RegExp, (hit: RegExpExecArray) => string, RequestHandler][] = [
  [
    /^\/tile\/(-?\d{1,3})\/(-?\d{1,3})$/,
    ([, i, j]) => `/${read<{ prefix: string }>("tiles.json").prefix}_${i}_${j}.json`,
    cache,
  ],
  [/^\/air\/(-?\d{1,3})\/(-?\d{1,3})$/, ([, i, j]) => `/a_${i}_${j}.jpg`, cache],
  [/^\/models(\/.+)$/, ([, rest]) => rest, models],
  [/^\/ride(\/[\w-]+)$/, ([, rest]) => rest, rides],
  [/^\/face(\/[\w-]+\.webp)$/, ([, rest]) => rest, faces],
  [/^\/buses$/, () => `/buses/${dayFor(readdirSync(join(CITY, "buses")), new Date())}`, city],
  [/^\/[a-z]+$/, ([all]) => all, city],
];
/** An idle connection stays open: a test that computed for seconds met one that had just been closed. */
const server = createServer({ keepAliveTimeout: 0 }, async (from, to) => {
  const { method, url = "/" } = from,
    path = url.split("?")[0],
    lost = () => {
      say(to, { why: "not here" }, 404);
    };
  try {
    if (method === "POST" && path === "/perf") {
      let body = "";
      for await (const part of from) {
        body += String(part);
        if (body.length > MOST) {
          say(to, { why: "too large" }, 413);
          return;
        }
      }
      if ((statSync(PERF, { throwIfNoEntry: false })?.size ?? 0) > FULL)
        renameSync(PERF, join(CACHE, "perf_old.jsonl"));
      appendFileSync(PERF, `${JSON.stringify(JSON.parse(body))}\n`);
      say(to, {});
      return;
    }
    if (method !== "GET") {
      lost();
      return;
    }
    if (path.startsWith("/live/")) {
      await air(path.slice(6), to);
      return;
    }
    if (path === "/news") {
      to.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" }).write(
        `retry: 700\n${told()}`,
      );
      ears.add(to);
      from.on("close", () => ears.delete(to));
      return;
    }
    if (path === "/rides") {
      say(
        to,
        readdirSync(join(grow, "rides"))
          .filter((f) => f.endsWith(".json"))
          .map((f) => f.slice(0, -5)),
      );
      return;
    }
    if (feeds[path]) {
      say(to, await feeds[path]());
      return;
    }
    for (const [shape, where, send] of ways) {
      const hit = shape.exec(path);
      if (hit) {
        from.url = where(hit);
        packed(from, to, () => {
          send(from, to, lost);
        });
        return;
      }
    }
    lost();
  } catch (e) {
    console.error(path, e);
    if (to.headersSent) to.destroy();
    else say(to, { why: "failed" }, e instanceof SyntaxError ? 400 : 500);
  }
});
server.listen({ host: "127.0.0.1", port: Number(port) }, () => {
  console.log(`city on ${port}`);
});
