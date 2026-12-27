import type { Body, Triple } from "./gun.ts";

const DEG = Math.PI / 180,
  HIP = 0.9 * DEG,
  SIGHT = 0.08 * DEG,
  WALKS = 1.5 * DEG,
  OPENS = 1.1 * DEG,
  FAST = 5,
  HIGH = 1.1,
  WIDE = 0.34;
/** How far a shot may go astray, in radians: less through the sights, more at a walk, and more after each shot. `bloom` is 0 to 1, `shakes` what the pace of a ride adds, half of it through the sights. */
export const spread = ({
  aim,
  speed,
  bloom,
  shakes = 0,
}: {
  aim: number;
  speed: number;
  bloom: number;
  shakes?: number;
}): number =>
  shakes * (1 - 0.5 * aim) +
  (HIP + WALKS * Math.min(1, speed / FAST)) * (1 - aim) +
  SIGHT * aim +
  OPENS * bloom * (1 - 0.6 * aim);
export const bloomed = (bloom: number, dt: number, shots: number): number =>
  Math.min(1, bloom * Math.exp(-5 * dt) + 0.34 * shots);
/** A way that strays from the one he points, evenly over the round spot of the spread. */
export const strayed = ([x, y, z]: Triple, wide: number, chance: () => number): Triple => {
  const a = chance() * Math.PI * 2,
    r = Math.tan(wide) * Math.sqrt(chance()),
    flat = Math.hypot(x, y) || 1e-6,
    side = [-y / flat, x / flat, 0],
    up = [-side[1] * z, side[0] * z, flat],
    to = [
      x + (side[0] * Math.cos(a) + up[0] * Math.sin(a)) * r,
      y + (side[1] * Math.cos(a) + up[1] * Math.sin(a)) * r,
      z + up[2] * Math.sin(a) * r,
    ],
    l = Math.hypot(...(to as [number, number, number]));
  return [to[0] / l, to[1] / l, to[2] / l];
};
/** The target nearest to where he points: how far off it is to the left and up, in radians, and how near to being hit, 1 on it and 0 at the edge of the help. */
export const nearest = (
  from: Triple,
  look: number,
  tilt: number,
  bodies: Iterable<Body>,
  cone: number,
  reach: number,
): { left: number; up: number; near: number } | null => {
  let best: { left: number; up: number; near: number } | null = null;
  for (const { x, y, z, size, wide = 1 } of bodies) {
    const dx = x - from[0],
      dy = y - from[1],
      flat = Math.hypot(dx, dy);
    if (flat > reach || flat < 0.5) continue;
    const left = Math.atan2(Math.sin(Math.atan2(dy, dx) - look), Math.cos(Math.atan2(dy, dx) - look)),
      up = Math.atan2(z + HIGH * size - from[2], flat) - tilt,
      half = Math.atan2(WIDE * size * wide, flat),
      off = Math.max(0, Math.hypot(left, up * 0.55) - half),
      near = 1 - off / cone;
    if (near > 0 && near > (best?.near ?? 0)) best = { left, up, near };
  }
  return best;
};
const SLOWS = 0.55,
  PULLS = 1.9;
/** On a controller the view turns slower over a target, so that he does not slide past it. */
export const dragged = (near: number): number => 1 - SLOWS * Math.min(1, near);
/** The gentle pull: only while he moves a stick himself, and never faster than he can feel as his own. */
export const pulled = ({ left, near }: { left: number; near: number }, moving: number, dt: number): number =>
  Math.max(-0.5, Math.min(0.5, left * PULLS)) * near * Math.min(1, moving) * dt;
