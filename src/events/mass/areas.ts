import { gap, type Point, within } from "../../design/polygon.ts";
import plan from "./areas.json" with { type: "json" };

/** Ground that a great crowd fills: inside an outline, or so many metres on both sides of a street. */
export interface Area {
  id: string;
  outline?: number[][];
  line?: number[][];
  half?: number;
  many: number;
  faces: number[];
  mingles: number;
  hours: number[][] /** No cars and buses there on that day. */;
  shut?: boolean;
}
export const areas: readonly Area[] = plan.areas;
/** The day of the city, written by the festivals. In the 1890s it is none. */
export const today = { month: 0, day: 0, /** Whether anybody has come yet, and is still there. */ out: false };
export const crowdDay = ({ month, day } = today): boolean => plan.days.some(([m, d]) => m === month && d === day);
/** Metres from the crowd; 0 inside it. */
export const offCrowd = ({ outline, line, half = 0 }: Area, x: number, y: number): number => {
  if (outline) return within([outline as Point[]], x, y) ? 0 : gap([outline as Point[]], x, y);
  const there = (line ?? []) as Point[];
  return Math.max(0, gap([[...there, ...there.slice(1, -1).reverse()]], x, y) - half);
};
export const inCrowd = (x: number, y: number, beyond = 0): boolean =>
  crowdDay() && areas.some((a) => offCrowd(a, x, y) <= beyond);
/** Whether he would walk or ride into people here just now. */
export const thronged = (x: number, y: number): boolean => today.out && inCrowd(x, y);
/** How many of them he hears talk at once: all round him inside it, fewer from far off. */
export const heard = (x: number, y: number): number =>
  today.out ? 45 / (1 + (Math.min(...areas.map((a) => offCrowd(a, x, y))) / 14) ** 2) : 0;
/** The ground of an area as outlines: a street is a row of long rounds, one for each of its straight parts. */
const shapesOf = ({ outline, line, half = 0 }: Area): number[][][] =>
  outline
    ? [outline]
    : (line ?? []).slice(1).map((to, k) => {
        const from = line![k],
          way = Math.atan2(to[1] - from[1], to[0] - from[0]),
          turn = (at: number[], start: number) =>
            Array.from({ length: 7 }, (_, q) => {
              const a = way + start + (q / 6) * Math.PI;
              return [at[0] + Math.cos(a) * half, at[1] + Math.sin(a) * half];
            });
        return [...turn(to, -Math.PI / 2), ...turn(from, Math.PI / 2)];
      });
const PIECE = 2,
  DEEP = 0.4;
/** The outer edge of all of it together, in pieces of a few metres. Nothing on wheels gets over it. */
export const rim = (): [ax: number, ay: number, bx: number, by: number][] => {
  const all = areas.flatMap((a) => shapesOf(a)),
    deep = (x: number, y: number): boolean =>
      all.some((s) => within([s as Point[]], x, y) && gap([s as Point[]], x, y) > DEEP);
  return all
    .flatMap((shape) =>
      shape.flatMap((a, k) => {
        const b = shape[(k + 1) % shape.length],
          many = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / PIECE)),
          at = (q: number) => [a[0] + ((b[0] - a[0]) * q) / many, a[1] + ((b[1] - a[1]) * q) / many];
        return Array.from({ length: many }, (_, q): [number, number, number, number] => {
          const [x, y] = at(q),
            [u, v] = at(q + 1);
          return [x, y, u, v];
        });
      }),
    )
    .filter(([ax, ay, bx, by]) => !deep((ax + bx) / 2, (ay + by) / 2));
};
/** Whether cars and buses stay out of here today. */
export const shutToday = (x: number, y: number): boolean =>
  crowdDay() && areas.some((a) => a.shut === true && offCrowd(a, x, y) === 0);
