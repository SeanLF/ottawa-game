import { covers } from "../../place/buildings/interiors/drawing.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import type { Spot } from "./places.ts";

export const away = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
export interface Room extends Spot {
  level: number;
}
export const roomAt = (plan: Inside["plan"] | undefined, p: Spot, level = 0): Room | null =>
  plan && covers(plan, p.x, p.y) ? { x: p.x, y: p.y, level } : null;
export const beside = <L>(
  inn: {
    plan: Inside["plan"];
    nearest: (x: number, y: number) => L;
    outside: (door: L, far: number) => readonly [number, number];
  } | null,
  p: Spot,
): Spot => {
  if (!inn || !covers(inn.plan, p.x, p.y)) return p;
  const [x, y] = inn.outside(inn.nearest(p.x, p.y), 2.6);
  return { x, y };
};
