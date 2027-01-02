import itemRules from "../../base/design/item-height.json" with { type: "json" };

type High = (x: number, y: number) => number;

export const SOLE = 0.02;
export const STEP = { up: itemRules.collisionAbove, holds: 0.5, down: 0.5 };
export const NEAR = 0.3;
const WIDE = 0.25,
  SIDES = [0, 1, 2, 3, 4, 5, 6, 7].map(
    (k) => [Math.cos((k * Math.PI) / 4) * WIDE, Math.sin((k * Math.PI) / 4) * WIDE] as const,
  );
const RISES = 3,
  STEEP = 1.8,
  AHEAD = 0.5;

export const underfoot = (roof: High, x: number, y: number, lift: number, up: number): number => {
  const here = roof(x, y),
    meets = (r: number): boolean => r > 0 && r + SOLE >= lift - STEP.down && r + SOLE <= lift + up;
  if (here + SOLE >= lift - STEP.down) return here;
  const best = Math.max(...SIDES.map(([a, b]) => roof(x + a, y + b)).filter(meets));
  return best > 0 ? best : here;
};
export const carries = (roof: number, lift: number, up: number): number =>
  roof > 0 && lift >= roof + SOLE - Math.max(NEAR, up) ? roof + SOLE : 0;
export const treads = (lift: number, floor: number, speed: number, dt: number): number | null => {
  const most = Math.max(RISES, speed * STEEP) * dt;
  if (floor >= lift) return Math.min(floor, lift + most);
  return lift - floor <= STEP.down ? Math.max(floor, lift - most) : null;
};
export const steep = (roof: High, x: number, y: number, vx: number, vy: number, lift: number): boolean => {
  const v = Math.hypot(vx, vy);
  return v > 1e-6 && roof(x + (vx / v) * AHEAD, y + (vy / v) * AHEAD) > lift + STEP.up;
};
const STRIDE = 0.2;
const UPHILL = 0.75;
export const strolls = (was: boolean, jumped: boolean, grounded: boolean): boolean => !jumped && (was || grounded);
export const reaches = (perch: boolean, strolled: boolean): number => (perch && !strolled ? STEP.up : NEAR);
export const gradual = (roof: High, from: { x: number; y: number; lift: number }, x: number, y: number): boolean => {
  const steps = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y) / STRIDE));
  const long = Math.hypot(x - from.x, y - from.y);
  const stands = Math.max(from.lift, carries(roof(from.x, from.y), from.lift, NEAR));
  let high = stands;
  for (let k = 1; k <= steps; k += 1) {
    const next = roof(from.x + ((x - from.x) * k) / steps, from.y + ((y - from.y) * k) / steps);
    if (next + SOLE > high + NEAR || next > stands + NEAR + (UPHILL * long * k) / steps) return false;
    high = next > 0 ? next + SOLE : 0;
  }
  return true;
};
