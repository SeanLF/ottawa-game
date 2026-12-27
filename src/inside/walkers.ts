import type { Post } from "../core/room.ts";

export interface Crowd {
  level: number;
  people: readonly { x: number; y: number }[];
}
const NEAR = 2,
  BODY = 0.24;
export const walkersNear = (
  crowds: readonly Crowd[],
  level: number,
  x: number,
  y: number,
  out: Post[] = [],
): Post[] => {
  for (const c of crowds)
    if (c.level === level)
      for (const p of c.people)
        if (Math.abs(p.x - x) < NEAR && Math.abs(p.y - y) < NEAR) out.push({ x: p.x, y: p.y, r: BODY });
  return out;
};
