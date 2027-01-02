import type { Motion } from "../../base/contracts/vehicle-motion.ts";

export interface Twist {
  spin: number;
}
const EASES = 3.2,
  MOST = 2.6;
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
