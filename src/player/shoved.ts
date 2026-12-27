import type { Motion } from "./move.ts";

/** What a blow from the side still does to his car: how fast it turns, radians a second to the left. */
export interface Twist {
  spin: number;
}
const EASES = 3.2,
  MOST = 2.6;
/** Another car pushes his: more speed that way, and a turn that his tires stop within half a second. */
export const shoved = (m: Motion, twist: Twist, { vx, vy, spin }: { vx: number; vy: number; spin: number }): void => {
  m.vx += vx;
  m.vy += vy;
  twist.spin = Math.max(-MOST, Math.min(MOST, twist.spin + spin));
};
export const turned = (m: Motion, twist: Twist, dt: number): void => {
  if (!twist.spin) return;
  m.face += twist.spin * dt;
  twist.spin *= Math.exp(-EASES * dt);
  if (Math.abs(twist.spin) < 0.02) twist.spin = 0;
};
