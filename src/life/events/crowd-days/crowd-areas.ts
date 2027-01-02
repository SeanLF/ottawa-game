import { gap, type Point, within } from "../../../base/design/polygon-math.ts";
import plan from "./crowd-areas.json" with { type: "json" };

export interface Area {
  id: string;
  outline?: number[][];
  line?: number[][];
  half?: number;
  many: number;
  faces: number[];
  mingles: number;
  hours: number[][];
  shut?: boolean;
}
export const areas: readonly Area[] = plan.areas;
export const today = { month: 0, day: 0, out: false };
export const crowdDay = ({ month, day } = today): boolean => plan.days.some(([m, d]) => m === month && d === day);
export const offCrowd = ({ outline, line, half = 0 }: Area, x: number, y: number): number => {
  if (outline) return within([outline as Point[]], x, y) ? 0 : gap([outline as Point[]], x, y);
  const there = (line ?? []) as Point[];
  return Math.max(0, gap([[...there, ...there.slice(1, -1).reverse()]], x, y) - half);
};
export const inCrowd = (x: number, y: number, beyond = 0): boolean =>
  crowdDay() && areas.some((a) => offCrowd(a, x, y) <= beyond);
export const thronged = (x: number, y: number): boolean => today.out && inCrowd(x, y);
export const heard = (x: number, y: number): number =>
  today.out ? 45 / (1 + (Math.min(...areas.map((a) => offCrowd(a, x, y))) / 14) ** 2) : 0;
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
export const shutToday = (x: number, y: number): boolean =>
  crowdDay() && areas.some((a) => a.shut === true && offCrowd(a, x, y) === 0);
