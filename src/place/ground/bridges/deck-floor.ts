import { floorSurface, solidAt } from "../../../base/core/solid-volume.ts";
import { type Edge, joints } from "./parapet.ts";

type Rings = readonly (readonly (readonly number[])[])[];
interface Grid {
  x: number;
  y: number;
  n: number;
  z: number[] | Float64Array;
}
export interface Floor {
  rings: Rings;
  grid: Grid;
  closed?: number;
}
export const outline = (rings: Rings) => {
  const offsets = new Uint32Array(rings.length + 1);
  for (let i = 0; i < rings.length; i++) offsets[i + 1] = offsets[i] + 2 * rings[i].length;
  const xy = new Float64Array(offsets[rings.length]);
  let k = 0;
  for (const ring of rings)
    for (const p of ring) {
      xy[k++] = p[0];
      xy[k++] = p[1];
    }
  const xs = rings[0].map((p) => p[0]),
    ys = rings[0].map((p) => p[1]);
  return { xy, offsets, box: new Float64Array([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]) };
};
export type Outline = ReturnType<typeof outline>;
const crosses = (ax: number, ay: number, bx: number, by: number, { x, y }: { x: number; y: number }) =>
  ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax;
export const contains = ({ xy, offsets }: Outline, x: number, y: number) => {
  const point = { x, y };
  let inside = false;
  for (let i = 1; i < offsets.length; i++)
    for (let k = offsets[i - 1] + 2; k < offsets[i]; k += 2)
      if (crosses(xy[k - 2], xy[k - 1], xy[k], xy[k + 1], point)) inside = !inside;
  return inside;
};
export const holds = (rings: Rings, x: number, y: number): boolean => {
  const point = { x, y };
  let inside = false;
  for (const r of rings)
    for (let k = 1; k < r.length; k += 1) {
      const a = r[k - 1],
        b = r[k];
      if (crosses(a[0], a[1], b[0], b[1], point)) inside = !inside;
    }
  return inside;
};
export const level = ({ x: x0, y: y0, n, z }: Grid, x: number, y: number): number => {
  const u = Math.max(0, (x - x0 - 0.5) / 2),
    v = Math.max(0, (y - y0 - 0.5) / 2),
    a = Math.min(n - 2, Math.floor(u)),
    b = Math.min(z.length / n - 2, Math.floor(v)),
    p = Math.min(1, u - a),
    q = Math.min(1, v - b),
    o = b * n + a;
  return (z[o] * (1 - p) + z[o + 1] * p) * (1 - q) + (z[o + n] * (1 - p) + z[o + n + 1] * p) * q;
};
export const plates = (d: Parameters<typeof joints>[0]): { rings: Edge[][]; grid: Grid }[] =>
  joints(d, holds).map(({ ring, z }) => ({
    rings: [ring],
    grid: { x: ring[0][0], y: ring[0][1], n: 2, z: [z, z, z, z] },
  }));
export const deckSurface = ({ rings, grid }: Floor, top?: (x: number, y: number) => number | null) =>
  floorSurface((x, y) => (holds(rings, x, y) ? (top ? top(x, y) : level(grid, x, y)) : null));
export const floorsOf = (all: readonly Floor[]) => {
  const boxed = all
    .filter((d) => !d.closed)
    .map((d) => {
      const xs = d.rings[0].map((p) => p[0]),
        ys = d.rings[0].map((p) => p[1]);
      return { surface: deckSurface(d), box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
    });
  return (x: number, y: number): number | null =>
    boxed.reduce((best: number | null, { surface, box }) => {
      if (x < box[0] || y < box[1] || x > box[2] || y > box[3]) return best;
      const z = solidAt(surface, { x, y })?.standing ?? null;
      return z === null ? best : Math.max(best ?? -Infinity, z);
    }, null);
};
