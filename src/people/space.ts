import { cored, type Outlined } from "../core/outlined.ts";

export interface Obstacle {
  x: number;
  y: number;
  r: number;
  moving?: boolean;
  slides?: boolean;
  outline?: Outlined;
}
const POST = 0.35,
  PUSHED = 1.1,
  ENTERS = 0.12,
  LEAST = 0.01;
export const staying = (posts: Iterable<Obstacle>, x: number, y: number): Obstacle[] =>
  cored(posts, x, y).filter(({ slides }: Obstacle) => !slides);
export const planted = (posts: Iterable<Obstacle>, x: number, y: number): boolean => {
  for (const q of cored(posts, x, y)) if (Math.hypot(q.x - x, q.y - y) < q.r + POST) return true;
  return false;
};
export const pushed = (p: { x: number; y: number }, posts: Iterable<Obstacle>): boolean => {
  for (const q of posts) if (q.moving && Math.hypot(q.x - p.x, q.y - p.y) < q.r + PUSHED) return true;
  return false;
};
export const enters = (p: { x: number; y: number }, x: number, y: number, posts: Iterable<Obstacle>): boolean => {
  for (const q of posts) {
    const far = Math.hypot(q.x - x, q.y - y);
    if (far < q.r + ENTERS && far < Math.hypot(q.x - p.x, q.y - p.y)) return true;
  }
  return false;
};
export const apart = (a: number, b: number, room: number, force: number): [number, number] => {
  const d = Math.hypot(a, b);
  if (d <= LEAST || d >= room) return [0, 0];
  const f = ((room - d) / room) * force;
  return [(a / d) * f - (b / d) * f * 0.5, (b / d) * f + (a / d) * f * 0.5];
};
