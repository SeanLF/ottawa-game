import { wrap } from "../../base/core/angle-wrap.ts";
import type { Spot } from "./lanes.ts";

export type Pose = Spot & { face: number };
export interface Bar {
  posts: Pose[];
  strip: Pose;
  laid: number | null;
  since: number;
}
export interface Numbers {
  from: number;
  apart: number;
  lane: number;
  turned: number;
  before: number;
  in: number;
  long: number;
  lasts: number;
}
const beside = (p: Pose, a: number, l: number): Spot => ({
  x: p.x + Math.cos(p.face) * a - Math.sin(p.face) * l,
  y: p.y + Math.sin(p.face) * a + Math.cos(p.face) * l,
});
export const across = (at: Pose, { apart, lane, turned, before, in: inwards }: Numbers, t: number): Bar => ({
  posts: [
    { ...beside(at, 0, lane), face: at.face + turned },
    { ...beside(at, apart, -inwards), face: at.face - turned },
  ],
  strip: { ...beside(at, -before, 0), face: at.face },
  laid: null,
  since: t,
});
export const pops = (
  { strip }: Pick<Bar, "strip">,
  was: Spot,
  now: Spot,
  wide: number,
  { long }: Pick<Numbers, "long">,
): boolean => {
  const c = Math.cos(strip.face),
    s = Math.sin(strip.face),
    on = (p: Spot): [number, number] => [
      (p.x - strip.x) * c + (p.y - strip.y) * s,
      (p.y - strip.y) * c - (p.x - strip.x) * s,
    ],
    [a, l] = on(was),
    [b, k] = on(now);
  if (a * b > 0 || a === b || Math.abs(b - a) > 12) return false;
  return Math.abs(l + ((k - l) * a) / (a - b)) < (long + wide) / 2;
};
export const swings = (p: Pose, to: Pose, dt: number): { pose: Pose; there: boolean } => {
  const far = Math.hypot(to.x - p.x, to.y - p.y),
    turn = wrap(to.face - p.face),
    step = Math.min(1, ((1.5 + far * 1.6) * dt) / Math.max(far, 1e-6));
  return {
    pose: {
      x: p.x + (to.x - p.x) * step,
      y: p.y + (to.y - p.y) * step,
      face: p.face + Math.sign(turn) * Math.min(Math.abs(turn), 1.9 * dt),
    },
    there: far < 0.05 && Math.abs(turn) < 0.02,
  };
};
export const NEAR = 8;
