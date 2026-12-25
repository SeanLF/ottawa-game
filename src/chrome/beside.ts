import type { Inside } from "../inside";
import { covers } from "../inside/drawing.ts";
import type { Spot } from "./places";

export const beside = <L>(inn: { plan: Inside["plan"]; nearest: (x: number, y: number) => L; outside: (door: L, far: number) => readonly [number, number] } | null, p: Spot): Spot => {
  if (!inn || !covers(inn.plan, p.x, p.y)) return p;
  const [x, y] = inn.outside(inn.nearest(p.x, p.y), 2.6);
  return { x, y };
};
