import type { Post } from "../../../base/core/body-collision.ts";

export interface Crowd {
  level: number;
  people: readonly { x: number; y: number }[];
}
const NEAR = 2,
  BODY = 0.24,
  TALL = 1.8;
export const walkersNear = (
  crowds: readonly Crowd[],
  level: number,
  x: number,
  y: number,
  standers: readonly Post[] = [],
): Post[] => {
  const out = standers.map((p): Post => ({ tall: TALL, ...p }));
  for (const c of crowds)
    if (c.level === level)
      for (const p of c.people)
        if (Math.abs(p.x - x) < NEAR && Math.abs(p.y - y) < NEAR) out.push({ x: p.x, y: p.y, r: BODY, tall: TALL });
  return out;
};
