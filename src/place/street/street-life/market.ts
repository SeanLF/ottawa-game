import { TODAY } from "../../../base/city-styles/city.ts";
import type { Post } from "../../../base/core/body-collision.ts";
import type { Row } from "../props/prop-rows.ts";

interface Road {
  at: number[];
  lanes: [forth: number, back: number];
  wide: number;
}
const BESIDE = 1.1,
  FEW = 3;
const gap = ({ x, y }: Post, [ax, ay, bx, by]: number[]): number => {
  const dx = bx - ax,
    dy = by - ay,
    t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(ax + dx * t - x, ay + dy * t - y);
};
export const isStall = ({ model, world }: Pick<Row, "model" | "world">): boolean =>
  world === TODAY && model.startsWith("bay_");
export const reaches = ({ at, lanes: [f, b], wide }: Road, stall: readonly Post[]): boolean => {
  const half = ((f + b) * wide) / 2 + BESIDE;
  for (let k = 0; k + 3 < at.length; k += 2)
    if (stall.some((p) => gap(p, at.slice(k, k + 4)) - p.r < half)) return true;
  return false;
};
export const marketStreets = (roads: readonly Road[], stalls: readonly Post[][]): Set<number> => {
  const box = stalls
    .flat()
    .reduce(
      (b, { x, y }) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)],
      [Infinity, Infinity, -Infinity, -Infinity],
    );
  const near = ({ at }: Road): boolean => {
    const xs = at.filter((_, k) => k % 2 === 0),
      ys = at.filter((_, k) => k % 2 === 1),
      room = 20;
    return (
      Math.max(...xs) > box[0] - room &&
      Math.min(...xs) < box[2] + room &&
      Math.max(...ys) > box[1] - room &&
      Math.min(...ys) < box[3] + room
    );
  };
  return new Set(
    roads.flatMap((road, k) => (near(road) && stalls.filter((s) => reaches(road, s)).length >= FEW ? [k] : [])),
  );
};
