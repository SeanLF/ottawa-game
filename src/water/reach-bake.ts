import { readFileSync, writeFileSync } from "node:fs";
import { inside, type Point } from "../beach/shore.ts";
import { bent } from "../core/bent.ts";
import type { Frame } from "../core/frame.ts";
import { beyond, joined, seam, type Shape, sizeOf } from "./reach.ts";

/** Carries the water on from the old edge at 2.5 km to past the last block: `node src/water/reach-bake.ts <ov_water.geojson> <water14.json> <file to write>` with the city data server up. Nothing inside the old edge changes, except that the shapes it cut off go on. The levels come from the ground of the served blocks, so those must be older than the new water: t33, where the laser's height of the river still is the ground. */
const [map, old, file] = process.argv.slice(2),
  CITY = "http://127.0.0.1:8318",
  FROM = 2500_00,
  TO = 3328_00,
  LAST = 3071,
  LINES = [-TO, -FROM, FROM, TO],
  CELL = 128,
  SAME = 0.4,
  KINDS = /^(river|canal|lake|pond|water|reservoir|stream)$/,
  SKATED = /^(Rideau Canal|Dow's Lake)/;
type Level = number | "near" | null;
interface Known {
  pieces: [wkt: string, level: Level][];
  weirs: number[][];
  lines: string;
}
interface Feature {
  properties: { subtype?: string; names?: { primary?: string } | null };
  geometry: { type: string; coordinates: Point[][] | Point[][][] };
}
interface Tile {
  ground: string;
  n: number;
}
const { toLocal } = bent((await (await fetch(`${CITY}/frame`)).json()) as Frame),
  cm = (v: number): number => Math.round(v * 100),
  open = (ring: Point[]): Point[] => ring.slice(0, -1);
const read = (wkt: string): Shape =>
  [...wkt.matchAll(/\(([^()]+)\)/g)].map(([, ring]) =>
    open(
      ring.split(",").map(
        (p) =>
          p
            .trim()
            .split(/\s+/)
            .map((v) => cm(Number(v))) as Point,
      ),
    ),
  );
const write = (shape: Shape): string =>
  `POLYGON (${shape.map((ring) => `(${[...ring, ring[0]].map(([x, y]) => `${(x / 100).toFixed(2)} ${(y / 100).toFixed(2)}`).join(", ")})`).join(", ")})`;
const known = JSON.parse(readFileSync(old, "utf8")) as Known,
  features = (JSON.parse(readFileSync(map, "utf8")) as { features: Feature[] }).features;
/** The skateway draws the canal and the lake south of the old edge; the laser saw both without water. */
const waters = features
  .filter(({ properties: p }) => KINDS.test(p.subtype ?? "") && !SKATED.test(p.names?.primary ?? ""))
  .flatMap(({ geometry: g }) =>
    g.type === "Polygon"
      ? [g.coordinates as Point[][]]
      : g.type === "MultiPolygon"
        ? (g.coordinates as Point[][][])
        : [],
  )
  .map(
    (s): Shape =>
      s.map((ring) =>
        open(ring).map(([a, b]): Point => {
          const [x, y] = toLocal(a, b);
          return [cm(x), cm(y)];
        }),
      ),
  );
const tiles = new Map<string, { high: Float32Array; n: number }>();
/** What the laser saw, from the ground of the blocks. */
const laser = async (shape: Shape): Promise<number[]> => {
  const [ring] = shape,
    xs = ring.map((p) => p[0] / 100),
    ys = ring.map((p) => p[1] / 100),
    step = Math.max(2, (sizeOf(shape) / 1e4 / 900) ** 0.5),
    out: number[] = [];
  for (let x = Math.max(-LAST, Math.min(...xs)) + step / 2; x < Math.min(LAST, Math.max(...xs)); x += step)
    for (let y = Math.max(-LAST, Math.min(...ys)) + step / 2; y < Math.min(LAST, Math.max(...ys)); y += step) {
      const wet = ([a, b]: number[]): boolean => {
        const u = (x + a) * 100,
          v = (y + b) * 100;
        return inside(ring, u, v) && !shape.slice(1).some((r) => inside(r, u, v));
      };
      if (
        Math.max(Math.abs(x), Math.abs(y)) < FROM / 100 + 8 ||
        ![
          [0, 0],
          [1.5, 0],
          [-1.5, 0],
          [0, 1.5],
          [0, -1.5],
        ].every(wet)
      )
        continue;
      const i = Math.floor(x / CELL),
        j = Math.floor(y / CELL),
        key = `${i}/${j}`,
        had =
          tiles.get(key) ??
          (await (async () => {
            const t = (await (await fetch(`${CITY}/tile/${key}`)).json()) as Tile;
            return { high: new Float32Array(Uint8Array.fromBase64(t.ground).buffer), n: t.n };
          })());
      tiles.set(key, had);
      out.push(had.high[Math.round((y - j * CELL) / 2) * had.n + Math.round((x - i * CELL) / 2)]);
    }
  return out.sort((a, b) => a - b);
};
const at = (all: number[], part: number): number => all[Math.floor((all.length - 1) * part)],
  shapes = known.pieces.map(([wkt, level]) => ({ shape: read(wkt), level, more: [] as Shape[] })),
  fresh: [string, Level][] = [];
for (const part of waters.flatMap((s) => beyond(s, FROM, TO))) {
  if (sizeOf(part) < 4e4) continue;
  const all = await laser(part),
    touching = shapes
      .map((one) => ({ one, long: seam(part, one.shape, LINES) }))
      .filter((t) => t.long > 100)
      .sort((a, b) => b.long - a.long),
    mine = touching.find((t) => t.one.level === null) ?? touching[0],
    [lo, md, hi] = [0.2, 0.4, 0.75].map((p) => at(all, p));
  const xs = part[0].map((p) => p[0] / 100),
    ys = part[0].map((p) => p[1] / 100),
    where = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(Math.round).join();
  if (mine) {
    if (all.length && typeof mine.one.level === "number" && Math.abs(md - mine.one.level) > SAME)
      throw new Error(`the water at ${where} stands at ${md}, the piece it goes on from at ${mine.one.level}`);
    mine.one.more.push(part);
    console.log(
      "goes on",
      where,
      Math.round(sizeOf(part) / 1e4),
      "m2, level",
      mine.one.level,
      "laser",
      md?.toFixed(2),
      "seam",
      Math.round(mine.long / 100),
      "m, touches",
      touching.length,
    );
  } else {
    const calm = all.length > 2 && (hi - lo < 0.7 || (sizeOf(part) < 3e8 && hi - lo < 2)),
      level = calm ? Math.round(md * 100) / 100 : null;
    fresh.push([write(part), level]);
    console.log(
      "new",
      where,
      Math.round(sizeOf(part) / 1e4),
      "m2, level",
      level,
      "laser",
      lo?.toFixed(2),
      hi?.toFixed(2),
    );
  }
}
const pieces = known.pieces.map((row, k): [string, Level] => {
  const { shape, level, more } = shapes[k];
  if (!more.length) return row;
  const [whole, ...rest] = joined([shape, ...more], LINES),
    sum = [shape, ...more].reduce((s, one) => s + sizeOf(one), 0);
  if (rest.length || Math.abs(sizeOf(whole) - sum) > 1)
    throw new Error(`piece ${k} fell into ${rest.length + 1} parts or lost ground: ${sizeOf(whole)} of ${sum}`);
  return [write(whole), level];
});
writeFileSync(file, JSON.stringify({ ...known, pieces: [...pieces, ...fresh] } satisfies Known));
console.log(
  known.pieces.length,
  "pieces before,",
  pieces.filter((p, k) => p !== known.pieces[k]).length,
  "go on,",
  fresh.length,
  "new",
);
