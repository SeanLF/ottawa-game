export interface Rush { x: number; y: number; vx: number; vy: number }
const FAST = 4.5, WARNED = 1.9, WIDE = 1.8, FORCE = 3.2;
export const aside = (x: number, y: number, { x: rx, y: ry, vx, vy }: Rush): [x: number, y: number] | null => {
  const speed = Math.hypot(vx, vy);
  if (speed < FAST) return null;
  const ux = vx / speed, uy = vy / speed, dx = x - rx, dy = y - ry, along = dx * ux + dy * uy, off = dy * ux - dx * uy;
  if (along < -0.5 || along > speed * WARNED || Math.abs(off) > WIDE) return null;
  const side = (off < 0 ? -1 : 1) * FORCE * (1.3 - Math.abs(off) / WIDE);
  return [-uy * side, ux * side];
};
