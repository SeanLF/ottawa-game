import { readFileSync, writeFileSync } from "node:fs";
import type { Point } from "../beach/shore.ts";
import { bent } from "../core/bent.ts";
import type { Frame } from "../core/frame.ts";
import { type Course, curve, iceIn, reach, type Row, stopsOf } from "./course.ts";
import { STEP } from "./lane.ts";
import plan from "./plan.json" with { type: "json" };

/** Makes the Skateway: `node src/water/skateway-bake.ts <ov_water.geojson> <file to write>` with the city data server up. The north comes from the blocks, the rest from the map and plan.json. */
const [map, file] = process.argv.slice(2),
  CITY = "http://127.0.0.1:8318",
  AHEAD = 960,
  tenth = (v: number): number => Math.round(v * 10) / 10;
interface Shape {
  properties: { subtype?: string; names?: { primary?: string } };
  geometry: { type: string; coordinates: Point[][] | Point[][][] };
}
const { toLocal } = bent((await (await fetch(`${CITY}/frame`)).json()) as Frame);
const south = (ring: Point[]): Point[] =>
  ring.flatMap((a, k) => {
    const b = ring[(k + 1) % ring.length],
      out: Point[] = a[1] <= plan.cut ? [a] : [];
    if (a[1] <= plan.cut !== b[1] <= plan.cut)
      out.push([a[0] + ((b[0] - a[0]) * (plan.cut - a[1])) / (b[1] - a[1]), plan.cut]);
    return out;
  });
const tidy = (ring: Point[]): Point[] =>
  ring
    .map(([x, y]): Point => [tenth(x), tenth(y)])
    .filter((p, k, all) => {
      const q = all[(k + 1) % all.length];
      return p[0] !== q[0] || p[1] !== q[1];
    });
const shapes = (JSON.parse(readFileSync(map, "utf8")) as { features: Shape[] }).features.filter(
  ({ properties: p }) =>
    /^(Rideau Canal|Dow's Lake)/.test(p.names?.primary ?? "") && /canal|lake/.test(p.subtype ?? ""),
);
const whole = shapes
    .flatMap(({ geometry: g }) =>
      g.type === "Polygon"
        ? [(g.coordinates as Point[][])[0]]
        : g.type === "MultiPolygon"
          ? (g.coordinates as Point[][][]).map((p) => p[0])
          : [],
    )
    .map((ring) => tidy(ring.map(([a, b]) => toLocal(a, b))))
    .filter((ring) => ring.some(([x, y]) => x > -900 && x < 1500 && y > -4100 && y < 700)),
  ice = whole.map((ring) => tidy(south(ring))).filter((ring) => ring.length > 2);
const key = (a: Point, b: Point): string => [a.join(), b.join()].sort().join(" "),
  sides = whole.flatMap((ring) => ring.map((a, k): [Point, Point] => [a, ring[(k + 1) % ring.length]])),
  times = Map.groupBy(sides, ([a, b]) => key(a, b));
const shore = sides.filter(([a, b]) => (times.get(key(a, b))?.length ?? 0) < 2);
const known = new Map<number, number[][]>();
for (let j = -20; j < 5; j += 1)
  for (let i = -2; i < 13; i += 1) {
    const { lane } = (await (await fetch(`${CITY}/tile/${i}/${j}`)).json()) as { lane?: string };
    if (!lane) continue;
    const rows = new Float32Array(Uint8Array.fromBase64(lane).buffer);
    for (let k = 0; k < rows.length; k += 9) {
      const row = Array.from(rows.subarray(k, k + 9)),
        all = known.get(row[0]) ?? [];
      all.push(row);
      known.set(row[0], all);
    }
  }
const on = iceIn({ ice }),
  [level] = [...known.values()][0].map((r) => r[8]);
const sided = (points: Point[], half: number, round: boolean): Row[] =>
  points.map((p, k) => {
    const many = points.length,
      at = (n: number): Point => (round ? points[(n + many) % many] : points[Math.max(0, Math.min(many - 1, n))]),
      [ax, ay] = at(k - 1),
      [bx, by] = at(k + 1),
      long = Math.hypot(bx - ax, by - ay),
      nx = -(by - ay) / long,
      ny = (bx - ax) / long;
    return [p[0], p[1], reach(on, p, [nx, ny], half), reach(on, p, [-nx, -ny], half)];
  });
/** Slides the line to the middle of the canal wherever both banks are near. */
const middle = (points: Point[]): Point[] => {
  let now = points;
  for (let turn = 0; turn < 6; turn += 1) {
    const rows = sided(now, 80, false),
      moved = now.map((p, k): Point => {
        if (k < 3 || rows[k][2] + rows[k][3] > plan.slim) return p;
        const [ax, ay] = now[k - 1],
          [bx, by] = now[Math.min(now.length - 1, k + 1)],
          long = Math.hypot(bx - ax, by - ay),
          off = ((rows[k][2] - rows[k][3]) / 2) * 0.7;
        return [p[0] - ((by - ay) / long) * off, p[1] + ((bx - ax) / long) * off];
      });
    now = curve(
      moved.map((p, k): Point => {
        const some = moved.slice(Math.max(0, k - 4), k + 5);
        return k < 3 || k > moved.length - 5
          ? p
          : [some.reduce((s, q) => s + q[0], 0) / some.length, some.reduce((s, q) => s + q[1], 0) / some.length];
      }),
      STEP,
    );
  }
  return now;
};
const flat = (rows: Row[]): Row[] => rows.map((r) => r.map(tenth) as Row),
  lines: Course["lines"] = [];
for (const [line, rows] of known) {
  rows.sort((a, b) => a[1] - b[1]);
  const holes = rows.filter((r, k) => k && r[1] !== rows[k - 1][1] + 1);
  if (holes.length) throw new Error(`line ${line} has a hole at ${holes.map((r) => r[1]).join()}`);
  const from = rows[0][1],
    all = rows.map((r): Row => [r[2], r[3], r[6], r[7]]),
    last = plan.canal[0];
  if (Math.hypot(rows[0][2] - last[0], rows[0][3] - last[1]) > 20) {
    lines.push({ line, from, round: false, rows: flat(all) });
    continue;
  }
  const more = sided(
    middle(curve([[all[0][0], all[0][1]], ...(plan.canal.slice(1) as Point[])], STEP))
      .slice(1)
      .reverse(),
    plan.half,
    false,
  );
  lines.push({ line, from: from + AHEAD - more.length, round: false, rows: flat([...more, ...all]) });
}
lines.push({
  line: 1000,
  from: 0,
  round: true,
  rows: flat(sided(curve(plan.lake as Point[], STEP, true, 60), plan.path, true)),
});
const course: Course = { level: Math.round(level * 1000) / 1000, ice, shore, lines };
writeFileSync(file, `${JSON.stringify(course)}\n`);
for (const { line, from, rows } of lines)
  console.log(
    "line",
    line,
    "from",
    from,
    "stops",
    rows.length,
    "narrowest",
    Math.min(...rows.map((r) => r[2] + r[3])),
    "ends",
    rows[0].join(),
    rows[rows.length - 1].join(),
  );
console.log(
  "ice",
  ice.map((r) => r.length).join(),
  "shore",
  shore.length,
  "level",
  course.level,
  "stops",
  stopsOf(course).length,
);
