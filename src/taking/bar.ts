import type { Spot } from "./lanes.ts";

export type Pose = Spot & { face: number };
/** A road block: where the cars stand, one behind the other on different sides, and the spikes before them in his lane. Whoever is quick goes round all three. */
export interface Bar {
  posts: Pose[] /** The middle of the strip, and the way of the street there. */;
  strip: Pose /** Since when the spikes lie there. */;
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
/** `at`: a place in his lane and the way he comes along it. */
export const across = (at: Pose, { apart, lane, turned, before, in: inwards }: Numbers, t: number): Bar => ({
  posts: [
    { ...beside(at, 0, lane), face: at.face + turned },
    { ...beside(at, apart, -inwards), face: at.face - turned },
  ],
  strip: { ...beside(at, -before, 0), face: at.face },
  laid: null,
  since: t,
});
/** Whether a car on its way from one place to the next rolls over the strip. */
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
/** The last metres to its post: it swings round and stands across the street. */
export const swings = (p: Pose, to: Pose, dt: number): { pose: Pose; there: boolean } => {
  const far = Math.hypot(to.x - p.x, to.y - p.y),
    turn = Math.atan2(Math.sin(to.face - p.face), Math.cos(to.face - p.face)),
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
