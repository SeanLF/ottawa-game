import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { createServer } from "vite";
import { halls, stairsOf, withHalls } from "../src/life/public-transport/concourse.ts";
import type { Deck } from "../src/place/ground/bridges/bridge-decks.ts";
import { plates } from "../src/place/ground/bridges/deck-floor.ts";
import type { Stair } from "../src/place/ground/stairs/stair-flight.ts";
import { flight, footed } from "../src/place/ground/stairs/stair-flight.ts";
import { barriersOf } from "../src/play/player/rails.ts";

Object.assign(globalThis, {
  fetch: async (url: string) => {
    if (url !== "/models/index.json") throw Error(url);
    return Response.json([]);
  },
  matchMedia: () => ({ matches: false, addEventListener: () => {} }),
  addEventListener: () => {},
  window: globalThis,
  innerWidth: 1280,
  innerHeight: 720,
  devicePixelRatio: 1,
  location: { search: "?still", href: "http://localhost/" },
  self: globalThis,
  localStorage: { getItem: () => null },
  sessionStorage: { getItem: () => null },
});
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  appType: "custom",
  logLevel: "error",
  optimizeDeps: { noDiscovery: true },
});
const bridge = (await server.ssrLoadModule(
    "/src/place/ground/bridges/bridge-decks.ts",
  )) as typeof import("../src/place/ground/bridges/bridge-decks.ts"),
  steps = (await server.ssrLoadModule(
    "/src/place/ground/stairs/index.ts",
  )) as typeof import("../src/place/ground/stairs/index.ts"),
  under = (await server.ssrLoadModule(
    "/src/place/ground/underground/index.ts",
  )) as typeof import("../src/place/ground/underground/index.ts");
const places = (await server.ssrLoadModule(
  "/src/interface/hud/places.ts",
)) as typeof import("../src/interface/hud/places.ts");
await places.landmarks;
await server.close();
const read = (name: string) =>
  JSON.parse(readFileSync(`${process.env.CITY_DIR ?? "builder/cache/city"}/${name}.json`, "utf8"));
under.dig(withHalls(read("under")));
const decks = (): Deck[] => read("bridges").decks,
  flights = () => steps.settle([...(read("stairs") as Stair[]), ...halls.flatMap(stairsOf)]).length;
const build = () => {
  const list = decks();
  return {
    list: bridge.layCity(list),
    along: barriersOf(list),
    old: barriersOf(list.filter((d) => !bridge.younger(d))),
  };
};
const memory = () => {
  if (!global.gc) throw Error("Run node --expose-gc tools/decks.ts");
  for (let i = 0; i < 3; i++) global.gc();
  const { heapUsed, arrayBuffers } = process.memoryUsage();
  return [heapUsed, arrayBuffers];
};
const before = memory(),
  kept = build(),
  middle = memory();
const count = flights(),
  after = memory();
console.log({ count, before, middle, after, bytes: after[0] + after[1] - before[0] - before[1] });
const points: number[] = [];
const grid = (a: number, b: number, c: number, d: number, z: number) => {
  for (let i = 0; i <= 20; i++)
    for (let j = 0; j <= 20; j++) points.push(a + ((c - a) * i) / 20, b + ((d - b) * j) / 20, z);
};
const edge = (x: number, y: number, z: number, nx: number, ny: number) => {
  for (const s of [-0.001, 0, 0.001]) points.push(x + nx * s, y + ny * s, z);
};
for (const d of decks()) {
  const xs = d.rings[0].map((p) => p[0]),
    ys = d.rings[0].map((p) => p[1]);
  grid(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), d.rings[0][0][2]);
  for (const { rings } of [d, ...plates(d)])
    for (const r of rings)
      for (let i = 1; i < r.length; i++) {
        const [x, y, z] = r[i - 1],
          [a, b, h] = r[i],
          long = Math.hypot(a - x, b - y) || 1;
        points.push(x, y, z);
        edge((x + a) / 2, (y + b) / 2, (z + h) / 2, (y - b) / long, (a - x) / long);
      }
}
const split = points.length;
for (const stair of [...(read("stairs") as Stair[]), ...halls.flatMap(stairsOf)]) {
  const f = flight(footed(stair, under.rampAt));
  grid(...f.box, f.foot);
  for (const { x, y, line, nx, ny } of f.cuts) {
    edge(x, y, line, ny, -nx);
    for (const s of [-stair.wide / 2, stair.wide / 2]) edge(x + s * nx, y + s * ny, line, nx, ny);
  }
}
const n = points.length / 3;
if (n < 200000) throw Error("Too few samples");
const speed = (runs: number) => {
  let sum = 0;
  const start = performance.now();
  for (let i = 0; i < runs; i++) {
    const k = i % 2 ? split + 3 * ((i * 7919) % ((points.length - split) / 3)) : 3 * ((i * 7919) % (split / 3));
    sum += (i % 2 ? steps.stairAt(points[k], points[k + 1]) : bridge.deckAt(points[k], points[k + 1])) ?? 0;
  }
  console.log({ runs, ms: performance.now() - start, sum });
};
speed(100000);
speed(1000000);
console.log(n, kept.along.length);
if (!process.argv.includes("--bench")) {
  const record = process.argv.includes("--record"),
    dir = ".scratch/decks",
    file = "tools/decks.json";
  if (record && process.argv.includes("--break")) throw Error("Cannot record a deliberate mismatch");
  mkdirSync(dir, { recursive: true });
  const hashes: Record<string, string> = record ? {} : JSON.parse(readFileSync(file, "utf8"));
  const differences = (name: string, path: string, raw: string) => {
    if (existsSync(path)) {
      const expected = JSON.parse(gunzipSync(readFileSync(path)).toString());
      let diff = 0;
      const actual: unknown[] = JSON.parse(raw),
        examples = [];
      for (let i = 0; i < Math.max(expected.length, actual.length); i++) {
        if (JSON.stringify(actual[i]) === JSON.stringify(expected[i])) continue;
        diff++;
        if (diff <= 5)
          examples.push({
            i,
            point: name.startsWith("rails") ? undefined : points.slice(i * 3, i * 3 + 3),
            expected: expected[i],
            actual: actual[i],
          });
      }
      console.error({ diff }, examples);
      writeFileSync(`${dir}/${name}.diff.json`, JSON.stringify({ diff, examples }, null, 2) + "\n");
    } else console.error("Run --record on the baseline revision to save individual answers.");
  };
  const compare = (name: string, answers: unknown[]) => {
    if (process.argv.includes("--break") && name === "deckAt") answers[0] = 12345;
    const raw = JSON.stringify(answers, (_, v) =>
        Object.is(v, -0) ? "-0" : typeof v === "number" && !Number.isFinite(v) ? String(v) : v,
      ),
      hash = createHash("sha256").update(raw).digest("hex"),
      path = `${dir}/${name}.gz`;
    if (record) {
      hashes[name] = hash;
      writeFileSync(path, gzipSync(raw));
    } else if (hash !== hashes[name]) {
      process.exitCode = 1;
      console.error(name, hash, "expected", hashes[name]);
      differences(name, path, raw);
    } else {
      if (!existsSync(path)) writeFileSync(path, gzipSync(raw));
      console.log(name, "matched");
    }
  };
  const check = (name: string, fn: (x: number, y: number, z: number) => unknown) =>
    compare(
      name,
      Array.from({ length: n }, (_, i) => fn(points[3 * i], points[3 * i + 1], points[3 * i + 2])),
    );
  compare("railsToday", Array.from(kept.along));
  compare("railsPast", Array.from(kept.old));
  const over = bridge.overhead(-100000, -100000, 200000),
    spans = bridge.spanned(-100000, -100000, 200000);
  check("deckAt", (x, y) => bridge.deckAt(x, y));
  if (!process.argv.includes("--break")) {
    check("stairAt", (x, y) => steps.stairAt(x, y));
    check("bellyAt", (x, y, z) => [
      bridge.bellyAt(x, y, z - 3),
      bridge.bellyAt(x, y, z + 3),
      bridge.bellyAt(x, y, z - 3, z + 1),
    ]);
    check("unbuilt", (x, y) => bridge.unbuilt(x, y));
    check("spanned", (x, y) => spans(x, y));
    check("overhead", (x, y) => over?.(x, y));
    check("deckName", (x, y) => places.deckName(kept.list, { x, y }));
  }
  if (record) writeFileSync(file, JSON.stringify(hashes, null, 2) + "\n");
}
