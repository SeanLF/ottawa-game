import type { Motion } from "../../base/contracts/vehicle-motion.ts";

export interface Knock {
  back: number;
  pitch: number;
  pivot: number;
  throws?: number;
}
const SOFT = 2,
  HARD = 9,
  LEAST = 0.3,
  KEPT = 0.6;
export const knocked = ({ back, throws }: Knock, m: Motion, nx: number, ny: number, down = 0): number => {
  const into = -(m.vx * nx + m.vy * ny);
  if (into <= 0) return 0;
  const hard = into >= SOFT && !m.down,
    tx = (m.vx + nx * into) * (hard ? KEPT : 1),
    ty = (m.vy + ny * into) * (hard ? KEPT : 1);
  m.vx = tx + (hard ? nx * into * back : 0);
  m.vy = ty + (hard ? ny * into * back : 0);
  if (!hard) return 0;
  m.jolt = Math.max(m.jolt, LEAST, Math.min(1, (into - SOFT) / (HARD - SOFT)));
  if (throws && into >= throws) m.down = down;
  return into;
};
export const nodded = ({ pitch, pivot }: Knock, nod: number): { tip: number; lift: number } => ({
  tip: pitch * nod,
  lift: pivot * Math.sin(pitch * nod),
});
