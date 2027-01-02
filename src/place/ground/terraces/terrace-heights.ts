import { z } from "zod";
import { nearestPoint } from "../../../base/core/solid-volume.ts";
import { insidePolygon } from "../../../base/design/polygon-math.ts";
import { flight, type Stair, standing, stepsOf } from "../stairs/stair-flight.ts";
import data from "./terraces.json" with { type: "json" };

const [n, text] = [z.number(), z.string().min(1)],
  spot = z.tuple([n, n]),
  risen = z.tuple([n, n, n]),
  terrace = z.strictObject({
    name: text,
    file: text,
    wall: text,
    from: z.int(),
    source: z.array(z.url()).min(1),
    styles: z.array(text),
    paved: z.boolean(),
    floor: n,
    polygon: z.array(risen).min(3),
    inner: z.array(spot).min(3),
    front: z.array(spot).min(2),
    line: z.array(z.tuple([n, n, n, n, n])).min(2),
    thick: z.number().positive(),
    walk: z.number().positive(),
    cheeks: z.tuple([z.array(risen).min(2), z.array(risen).min(2)]),
    stairs: z.strictObject({ wide: z.number().positive(), n: z.int().positive(), at: z.array(risen).min(2) }),
  });
export type Terrace = z.infer<typeof terrace>;
type Line = readonly (readonly number[])[];
interface Source {
  far: number;
  z: number;
}
export const rows: readonly Terrace[] = z.array(terrace).parse(data.rows);
const GRID = 2,
  CELL = GRID * Math.SQRT2 + 0.02,
  BED = 3,
  EACH = 0.5,
  TOP = 2,
  BEHIND = 3,
  BEFORE = 4,
  STONE = 0,
  UNDER = 0.03;

export const nearestOn = (line: Line, x: number, y: number, column: number): Source => {
  let far = Infinity,
    z = 0;
  for (let k = 1; k < line.length; k += 1) {
    const a = line[k - 1],
      b = line[k],
      [px, py] = nearestPoint([a[0], a[1]], [b[0], b[1]], x, y),
      off = Math.hypot(px - x, py - y);
    if (off >= far) continue;
    const t = Math.hypot(px - a[0], py - a[1]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
    far = off;
    z = a[column] + (b[column] - a[column]) * t;
  }
  return { far, z };
};
export const mixed = (sources: readonly Source[]): number => {
  const on = sources.filter(({ far }) => far <= 0);
  if (on.length) return on.reduce((sum, { z }) => sum + z, 0) / on.length;
  const all = sources.reduce((sum, { far }) => sum + 1 / far, 0);
  return sources.reduce((sum, { far, z }) => sum + z / far, 0) / all;
};
const closed = (ring: Line): Line => [...ring, ring[0]],
  from = ({ far, z }: Source, room: number): Source => ({ far: Math.max(0, far - room), z });
const stairOf = ({ stairs: { wide, n, at } }: Terrace): Stair => ({
  id: 0,
  wide,
  sort: STONE,
  n,
  at: at.flatMap(([x, y, z]) => [x, y, z, at[0][2]]),
});
export const terraced = (row: Terrace) => {
  const { polygon, line, front, inner, floor, walk, stairs, cheeks } = row,
    low = stairs.at[0],
    steps = stepsOf(flight(stairOf(row))),
    below = [...line, ...front.toReversed()],
    edge = closed(polygon),
    level = closed(inner.map(([x, y]) => [x, y, floor])),
    foots = [...cheeks.map((c) => c.map(([x, y]) => [x, y, low[2]])), [cheeks[0].at(-1), cheeks[1].at(-1)]].map((c) =>
      c.flatMap((p) => (p ? [[p[0], p[1], low[2]]] : [])),
    ),
    isLow = (x: number, y: number): boolean => insidePolygon(below, x, y);
  const walked = (x: number, y: number): number | null => {
    const step = standing(steps, x, y);
    if (step !== null) return step;
    if (isLow(x, y) || !insidePolygon(polygon, x, y)) return null;
    const behind = nearestOn(line, x, y, BEHIND);
    return behind.far < walk ? behind.z : null;
  };
  const laid = (x: number, y: number): number => {
    const around = nearestOn(edge, x, y, TOP);
    if (isLow(x, y))
      return mixed([
        from(nearestOn(line, x, y, BEFORE), BED),
        ...foots.map((c) => from(nearestOn(c, x, y, TOP), BED)),
        around,
      ]);
    const before = nearestOn(line, x, y, BEFORE);
    if (before.far < CELL) return before.z;
    const behind = nearestOn(line, x, y, BEHIND);
    return mixed([
      insidePolygon(inner, x, y) ? { far: 0, z: floor } : nearestOn(level, x, y, TOP),
      from({ far: behind.far, z: behind.z - UNDER }, walk),
      around,
    ]);
  };
  return { walked, laid, isLow };
};
const wallEdges = ({ line, cheeks, stairs, thick }: Terrace): number[] => {
  const low = stairs.at[0][2],
    head = cheeks.map(([p]) => p.slice(0, 2).join()),
    runs = [
      ...line.slice(1).map((b, k) => [line[k], b]),
      ...cheeks.flatMap((c) =>
        c.slice(1).map((b, k) => [
          [...c[k], low, low],
          [...b, low, low],
        ]),
      ),
    ].filter((run) => !run.every((p) => head.includes(p.slice(0, 2).join())));
  return runs.flatMap(([a, b]) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.ceil(long / EACH),
      at = (t: number, c: number): number => a[c] + (b[c] - a[c]) * t,
      nx = (((a[1] - b[1]) / long) * thick) / 2,
      ny = (((b[0] - a[0]) / long) * thick) / 2;
    return Array.from({ length: n }, (_, k) => [k / n, (k + 1) / n]).flatMap(([u, v]) => {
      const foot = Math.min(at(u, BEFORE), at(v, BEFORE)),
        high = Math.min(at(u, TOP), at(v, TOP)) - foot;
      return [1, -1].flatMap((side) => [
        at(u, 0) + nx * side,
        at(u, 1) + ny * side,
        at(v, 0) + nx * side,
        at(v, 1) + ny * side,
        0.01,
        high,
        foot,
        -1,
      ]);
    });
  });
};
export const edgesOf = (file: string): number[] => rows.filter((row) => row.file === file).flatMap(wallEdges);
