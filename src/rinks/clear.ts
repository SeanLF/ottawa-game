import climate from "../months.json" with { type: "json" };
import places from "./places.json" with { type: "json" };
import rules from "./rinks.json" with { type: "json" };
import type { Point } from "./turn";

const ROOM = 1.2, rings = places.map(({ ring, kind }) => { const at = ring as Point[], xs = at.map((p) => p[0]), ys = at.map((p) => p[1]); const frost = rules.frost[rules.kinds[kind as keyof typeof rules.kinds].frost as keyof typeof rules.frost]; return { at, months: climate.reduce((mask, { snow }, k) => mask | (snow >= frost ? 1 << k : 0), 0), box: [Math.min(...xs) - ROOM, Math.min(...ys) - ROOM, Math.max(...xs) + ROOM, Math.max(...ys) + ROOM] }; });
type Ring = (typeof rings)[number];
export type Taken = (x: number, y: number) => boolean;
const within = ({ at, box: [ax, ay, bx, by] }: Ring, x: number, y: number): boolean => {
  if (x < ax || x > bx || y < ay || y > by) return false;
  let on = false, near = Infinity;
  at.forEach(([px, py], k) => {
    const [qx, qy] = at[(k + 1) % at.length], ux = qx - px, uy = qy - py, t = Math.max(0, Math.min(1, ((x - px) * ux + (y - py) * uy) / (ux * ux + uy * uy || 1)));
    near = Math.min(near, Math.hypot(px + ux * t - x, py + uy * t - y));
    if (py > y !== qy > y && x < ux * (y - py) / uy + px) on = !on;
  });
  return on || near < ROOM;
};
export const taken = (x0: number, y0: number, size: number): Taken | null => {
  const some = rings.filter(({ box: [ax, ay, bx, by] }) => ax < x0 + size && bx > x0 && ay < y0 + size && by > y0);
  if (!some.length) return null;
  return (x, y) => some.some((ring) => within(ring, x, y));
};
export const without = (rows: Float32Array, wide: number, gone: Taken | null, beside: Float32Array = rows, step = wide): Float32Array => (gone ? rows.filter((_, k) => { const o = Math.floor(k / wide) * step; return !gone(beside[o], beside[o + 1]); }) : rows);
export const iced = (x: number, y: number): number => rings.reduce((mask, ring) => (within(ring, x, y) ? mask | ring.months : mask), 0);
