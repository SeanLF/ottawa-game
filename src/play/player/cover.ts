import type { Edges } from "../../base/core/body-collision.ts";
import { type Box, boxed, boxOf, type Part, type Triple } from "../games/zombies/gun-state.ts";
import { crouched } from "./crouch.ts";

const AT: Record<Part, number> = { head: 1.6, chest: 1.3, belly: 1, leg: 0.5 },
  BY = 0.2,
  DEEP = 9,
  NEAR = 50,
  TALL = 3;
export const walled = (list: Iterable<Edges | undefined>, from: Triple, to: Triple): boolean => {
  const vx = to[0] - from[0],
    vy = to[1] - from[1],
    x0 = Math.min(from[0], to[0]),
    x1 = Math.max(from[0], to[0]),
    y0 = Math.min(from[1], to[1]),
    y1 = Math.max(from[1], to[1]);
  for (const one of list) {
    const e = one?.edges;
    if (e)
      for (let k = 0; k < e.length; k += 8) {
        const ax = e[k],
          ay = e[k + 1],
          bx = e[k + 2],
          by = e[k + 3];
        if (Math.max(ax, bx) < x0 || Math.min(ax, bx) > x1 || Math.max(ay, by) < y0 || Math.min(ay, by) > y1) continue;
        const dx = bx - ax,
          dy = by - ay,
          cross = vx * dy - vy * dx;
        if (Math.abs(cross) < 1e-9) continue;
        const t = ((ax - from[0]) * dy - (ay - from[1]) * dx) / cross,
          u = ((ax - from[0]) * vy - (ay - from[1]) * vx) / cross,
          z = from[2] + (to[2] - from[2]) * t,
          starts = e[k + 4];
        if (t > 0 && t < 1 && u >= 0 && u <= 1 && z < e[k + 6] + e[k + 5] && z > e[k + 6] + (starts || -DEEP))
          return true;
      }
  }
  return false;
};
export interface Between {
  walls: Iterable<Edges | undefined>;
  cars: Iterable<Box>;
  struck: (from: Triple, way: Triple, reach: number) => { far: number } | null;
}
export const hides = ({ walls, cars, struck }: Between, from: Triple, to: Triple): boolean => {
  const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]],
    far = Math.hypot(...d),
    reach = far - BY;
  if (reach <= 0) return false;
  const way: Triple = [d[0] / far, d[1] / far, d[2] / far],
    end: Triple = [from[0] + way[0] * reach, from[1] + way[1] * reach, from[2] + way[2] * reach];
  return walled(walls, from, end) || boxed(from, way, cars, reach) !== null || struck(from, way, reach) !== null;
};
export const partAt = (him: { x: number; y: number; z: number }, part: Part, high: number): Triple => [
  him.x,
  him.y,
  him.z + AT[part] * high,
];
export const boxesOf = (
  cars: Iterable<Omit<Parameters<typeof boxOf>[0], "tall"> & { tall?: number }>,
  { x, y }: { x: number; y: number },
): Box[] =>
  [...cars].filter((c) => Math.hypot(c.x - x, c.y - y) < NEAR).map((c) => boxOf({ ...c, tall: c.tall ?? TALL }));
export const around: { now: (() => { him: { x: number; y: number; z: number }; between: Between } | null) | null } = {
  now: null,
};
export const covered = (from: Triple, part: Part): boolean => {
  const now = around.now?.();
  return now ? hides(now.between, from, partAt(now.him, part, crouched().high)) : false;
};
