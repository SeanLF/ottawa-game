import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import type { LayerSpecification, StyleSpecification } from "maplibre-gl";
import { z } from "zod";
import { addressOf, place, spotOf } from "../../src/interface/hud/corner/map-coordinates.ts";
import type { Row, Square } from "../../src/interface/hud/corner/map-data-schema.ts";
import { thenLayers } from "../../src/interface/hud/historic-map.ts";
import { markLayer } from "../../src/interface/hud/landmark-layer.ts";
import { quiet } from "../../src/interface/hud/map-style.ts";
import old from "../../src/place/buildings/old-town/bake-old-map.json" with { type: "json" };

interface Point {
  x: number;
  y: number;
}
type About = Record<string, number | string | boolean>;
interface Feature {
  type: 0 | 1 | 2 | 3;
  properties: About;
}
interface Found extends Feature {
  loadGeometry(): Point[][];
}
interface Read {
  layers: Record<string, { length: number; feature(k: number): Found }>;
}
interface Said {
  evaluate(at: { zoom: number }, feature: Feature): unknown;
}
const WORKSHOP = process.env.OTTAWA_WORKSHOP ?? join(homedir(), "Developer/ottawa-workshop"),
  CACHE = join(WORKSHOP, "corner-map"),
  OUT = join(WORKSHOP, "grow/page/models/corner"),
  here = join(import.meta.dirname, "../.."),
  from = createRequire(realpathSync(join(here, "node_modules/maplibre-gl/package.json"))),
  { VectorTile, classifyRings } = (await import(from.resolve("@mapbox/vector-tile"))) as {
    VectorTile: new (pbf: unknown) => Read;
    classifyRings: (rings: Point[][]) => Point[][][];
  },
  { PbfReader } = (await import(from.resolve("pbf"))) as { PbfReader: new (bytes: Uint8Array) => unknown },
  spec = (await import(from.resolve("@maplibre/maplibre-gl-style-spec"))) as {
    featureFilter: (filter: unknown, key: string) => { filter: (at: { zoom: number }, f: Feature) => boolean };
    expression: {
      createPropertyExpression: (said: unknown, key: string, of: unknown) => { result: string; value: Said };
    };
    latest: Record<string, Record<string, { default?: unknown }>>;
  };
const style = quiet(JSON.parse(readFileSync(join(CACHE, "styles/ofm/liberty.json"), "utf8")) as StyleSpecification),
  lake = style.layers.find(({ id }) => id === "water"),
  { ground, called } = thenLayers(lake),
  first = style.layers.findIndex((l) => l.type === "symbol"),
  apart = (layer: LayerSpecification): LayerSpecification[] =>
    JSON.stringify(layer).includes('["get","main"]')
      ? [
          { ...layer, filter: ["!", ["has", "main"]] } as LayerSpecification,
          { ...layer, filter: ["has", "main"] } as LayerSpecification,
        ]
      : [layer],
  specs = [...style.layers.slice(0, first), ...ground, ...style.layers.slice(first), ...called, markLayer]
    .flatMap(apart)
    .filter((l) => l.type !== "background" && !l.id.startsWith("label_")),
  MAIN: Feature = { type: 2, properties: { main: 1 } },
  PLAIN: Feature = { type: 2, properties: {} };
const said = (layer: LayerSpecification, part: "paint" | "layout", key: string, zoom: number, f: Feature): unknown => {
  const given = (layer[part] as Record<string, unknown> | undefined)?.[key],
    of = spec.latest[`${part}_${layer.type}`][key];
  if (given === undefined) return of.default;
  if (!Array.isArray(given) || typeof given[0] !== "string" || key === "text-font") return given;
  const made = spec.expression.createPropertyExpression(given, key, of);
  if (made.result !== "success") throw new Error(`${layer.id} ${key}`);
  return made.value.evaluate({ zoom }, f);
};
const near = (n: number): number => Number(n.toFixed(3));
const rows: Row[] = specs.map((layer, k): Row => {
  const main = JSON.stringify((layer as { filter?: unknown }).filter) === '["has","main"]' ? MAIN : PLAIN,
    paint = (key: string, zoom = 15): unknown => said(layer, "paint", key, zoom, main),
    layout = (key: string): unknown => said(layer, "layout", key, 15, main),
    base = {
      id: layer.id,
      from: layer.id.startsWith("water_name") ? place.least : (layer.minzoom ?? 0),
      to: layer.maxzoom ?? 24,
    };
  if (layer.type === "fill") return { ...base, type: "fill" };
  if (layer.type === "line")
    return {
      ...base,
      type: "line",
      wide: place.steps.map((zoom) => near(paint("line-width", zoom) as number)),
      cap: layout("line-cap") as "butt",
      join: layout("line-join") as "miter",
      dash: (paint("line-dasharray") as number[] | undefined) ?? [],
      offset: paint("line-offset") as number,
      alpha: near(paint("line-opacity") as number),
    };
  if (layer.type !== "symbol") throw new Error(`no painter for ${specs[k].id}`);
  return {
    ...base,
    type: "name",
    size: layout("text-size") as number,
    halo: paint("text-halo-width") as number,
    apart: layout("text-letter-spacing") as number,
    most: layout("text-max-width") as number,
    along: layout("symbol-placement") === "line",
    shout: layout("text-transform") === "uppercase",
    font: layout("text-font") as string[],
  };
});
const tests = specs.map((layer) => {
  const { filter } = layer as { filter?: unknown };
  return filter ? spec.featureFilter(filter, layer.id) : null;
});
const groups: number[][] = [],
  keys = new Map<string, number>(),
  groupOf = (mine: number[]): number => {
    const key = mine.join();
    let at = keys.get(key);
    if (at === undefined) {
      at = groups.push(mine) - 1;
      keys.set(key, at);
    }
    return at;
  };
const steps = (ring: Point[]): number[] => {
  const out: number[] = [];
  let px = 0,
    py = 0;
  ring.forEach(({ x, y }, k) => {
    if (k && x === px && y === py) return;
    out.push(x - px, y - py);
    px = x;
    py = y;
  });
  return out;
};
const fed = (layer: LayerSpecification, k: number, source: string, sheet: string | undefined, f: Feature): boolean =>
  "source" in layer &&
  layer.source === source &&
  layer["source-layer"] === sheet &&
  (tests[k]?.filter({ zoom: 15 }, f) ?? true);
const put = (into: Square, source: string, sheet: string | undefined, f: Feature, rings: () => Point[][]): void => {
  const mine = specs.flatMap((l, k) => (fed(l, k, source, sheet, f) ? [k] : [])),
    drawn = mine.filter((k) => rows[k].type !== "name");
  if (!mine.length) return;
  const all = rings(),
    closed = f.type === 3;
  if (drawn.length)
    for (const shape of closed ? classifyRings(all) : all.map((line) => [line]))
      into.shapes.push([groupOf(drawn), closed ? 1 : 0, ...shape.map(steps)]);
  for (const k of mine.filter((one) => rows[one].type === "name")) {
    const name = String(said(specs[k], "layout", "text-field", 15, f) ?? "");
    if (name) into.names.push(...all.map((line): Square["names"][number] => [k, name, steps(line)]));
  }
};
const tile = (x: number, y: number): Square => {
  const { stdout: bytes } = spawnSync(
      join(CACHE, "bin/go-pmtiles"),
      ["tile", join(CACHE, `${place.planet}.pmtiles`), "14", String(x), String(y)],
      { maxBuffer: 2 ** 28 },
    ),
    into: Square = { shapes: [], names: [] };
  if (!bytes.length) return into;
  const { layers } = new VectorTile(new PbfReader(bytes[0] === 31 ? gunzipSync(bytes) : bytes));
  for (const [sheet, all] of Object.entries(layers))
    for (let k = 0; k < all.length; k += 1) {
      const f = all.feature(k);
      put(into, "openmaptiles", sheet, f, () => f.loadGeometry());
    }
  return into;
};
const way = z.array(z.array(z.number())),
  bygones = z.object({
    properties: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
    geometry: z.discriminatedUnion("type", [
      z.object({ type: z.literal("LineString"), coordinates: way.transform((line) => [line]) }),
      z.object({ type: z.literal("Polygon"), coordinates: z.array(way) }),
      z.object({ type: z.literal("MultiLineString"), coordinates: z.array(way) }),
      z.object({ type: z.literal("MultiPolygon"), coordinates: z.array(z.array(way)) }),
    ]),
  });
const bygone = (): Square => {
  const into: Square = { shapes: [], names: [] },
    at = ([lng, lat]: number[]): Point => {
      const { x, y } = spotOf(lng, lat);
      return { x: Math.round((x - place.home.x) * 4096), y: Math.round((y - place.home.y) * 4096) };
    };
  for (const [name, { features }] of Object.entries(old))
    for (const { geometry, properties } of z.array(bygones).parse(features)) {
      const lines = geometry.type === "MultiPolygon" ? geometry.coordinates.flat() : geometry.coordinates;
      put(into, `then-${name}`, undefined, { type: geometry.type.endsWith("Polygon") ? 3 : 2, properties }, () =>
        lines.map((line) => line.map(at)),
      );
    }
  return into;
};
const HALF = 2048,
  touches = (line: number[], q: number): boolean => {
    let x = 0,
      y = 0,
      left = Infinity,
      right = -Infinity,
      top = Infinity,
      foot = -Infinity;
    for (let k = 0; k < line.length; k += 2) {
      x += line[k];
      y += line[k + 1];
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      foot = Math.max(foot, y);
    }
    return (q & 1 ? right >= HALF : left <= HALF) && (q >> 1 ? foot >= HALF : top <= HALF);
  },
  quarter = ({ shapes, names }: Square, q: number): Square => ({
    shapes: shapes.filter(([, , outer]) => touches(outer, q)),
    names: names.filter(([, , line]) => touches(line, q)),
  });
mkdirSync(OUT, { recursive: true });
const sizes: number[] = [],
  write = (name: string, square: Square): void => {
    const bytes = gzipSync(JSON.stringify(square), { level: 9 });
    sizes.push(bytes.length);
    writeFileSync(join(OUT, basename(addressOf(name))), bytes, {
      flag: process.argv.includes("again") ? "w" : "wx",
    });
  };
write("then", bygone());
const split: string[] = [],
  { x0, y0, x1, y1 } = place.reach;
for (let y = y0; y <= y1; y += 1)
  for (let x = x0; x <= x1; x += 1) {
    const whole = tile(x, y);
    if (whole.shapes.length < place.many) write(`${x}_${y}`, whole);
    else {
      split.push(`${x}_${y}`);
      for (let q = 0; q < 4; q += 1) write(`${x}_${y}_${q}`, quarter(whole, q));
    }
  }
writeFileSync(
  join(here, "src/interface/hud/corner/map-data-schema.json"),
  `${JSON.stringify({ why: "The layers of map-style.ts and historic-map.ts as the corner map draws them, with the width of each line at every zoom step of place.json. `split` are the crowded squares that come in four quarters. Written by tools/corner/make.ts.", rows, groups, split })}\n`,
);
console.log(
  `${sizes.length} files, ${(sizes.reduce((a, b) => a + b, 0) / 1e6).toFixed(2)} MB, largest ${(Math.max(...sizes) / 1e3).toFixed(0)} KB, then ${(sizes[0] / 1e3).toFixed(0)} KB, ${groups.length} groups`,
);
