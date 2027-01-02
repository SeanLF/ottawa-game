import { rinkFrost } from "../../../base/contracts/surfaces.ts";
import climate from "../../../base/core/months.json" with { type: "json" };
import { yards } from "../courts/court-layouts.ts";
import { outline, type Place } from "../pitches/pitch-lines.ts";
import fields from "../pitches/places.json" with { type: "json" };
import type { Point } from "./loop-paths.ts";
import places from "./places.json" with { type: "json" };
import { pools } from "./pool-layouts.ts";
import rules from "./rinks.json" with { type: "json" };

const ROOM = 1.2,
  EDGE = 0.1,
  ALWAYS = 0xfff;
const boxed = (at: Point[]) => {
  const xs = at.map((p) => p[0]),
    ys = at.map((p) => p[1]);
  return [Math.min(...xs) - ROOM, Math.min(...ys) - ROOM, Math.max(...xs) + ROOM, Math.max(...ys) + ROOM];
};
const wet = pools.map(({ loop: { at }, rink }) => ({ at, months: ALWAYS, box: boxed(at), room: rink ? ROOM : EDGE }));
const played = yards.map(({ ring }) => ({ at: ring, months: ALWAYS, box: boxed(ring), room: EDGE }));
const pitched = (fields.places as unknown as Place[]).map((p) => {
  const at = outline(p);
  return {
    at,
    months: ALWAYS,
    box: boxed(at),
    room: EDGE,
    hard: ["basketball", "skate", "volleyball"].includes(p.sport),
  };
});
const rings = [
  ...wet,
  ...played,
  ...pitched,
  ...places.map(({ ring, kind }) => {
    const at = ring as Point[],
      frost = rinkFrost(rules.kinds[kind as keyof typeof rules.kinds].frost);
    return {
      at,
      months: climate.reduce((mask, { snow }, k) => mask | (snow >= frost ? 1 << k : 0), 0),
      box: boxed(at),
      room: ROOM,
    };
  }),
];
type Ring = (typeof rings)[number];
export type Taken = (x: number, y: number) => boolean;
const within = ({ at, room, box }: Ring, x: number, y: number): boolean => {
  if (x < box[0] || x > box[2] || y < box[1] || y > box[3]) return false;
  let on = false,
    near = Infinity;
  for (let k = 0; k < at.length; k += 1) {
    const p = at[k],
      q = at[(k + 1) % at.length],
      px = p[0],
      py = p[1],
      qy = q[1],
      ux = q[0] - px,
      uy = qy - py,
      t = Math.max(0, Math.min(1, ((x - px) * ux + (y - py) * uy) / (ux * ux + uy * uy || 1)));
    near = Math.min(near, Math.hypot(px + ux * t - x, py + uy * t - y));
    if (py > y !== qy > y && x < (ux * (y - py)) / uy + px) on = !on;
  }
  return on || near < room;
};
const over = (all: Ring[], x0: number, y0: number, size: number): Taken | null => {
  const some = all.filter(({ box: [ax, ay, bx, by] }) => ax < x0 + size && bx > x0 && ay < y0 + size && by > y0);
  if (!some.length) return null;
  return (x, y) => some.some((ring) => within(ring, x, y));
};
export const taken = (x0: number, y0: number, size: number): Taken | null => over(rings, x0, y0, size);
export const covered = (x0: number, y0: number, size: number): Taken | null =>
  over([...played, ...pitched.filter(({ hard }) => hard)], x0, y0, size);
export const without = (
  rows: Float32Array,
  wide: number,
  gone: Taken | null,
  beside: Float32Array = rows,
  step = wide,
): Float32Array =>
  gone
    ? rows.filter((_, k) => {
        const o = Math.floor(k / wide) * step;
        return !gone(beside[o], beside[o + 1]);
      })
    : rows;
export const iced = (x: number, y: number): number =>
  rings.reduce((mask, ring) => (within(ring, x, y) ? mask | ring.months : mask), 0);
