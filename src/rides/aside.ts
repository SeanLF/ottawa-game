export interface Berth {
  from: number;
  wide: number;
  ahead: number;
}
export interface Rush {
  x: number;
  y: number;
  vx: number;
  vy: number;
  berth?: Berth;
  dread?: number;
  down?: boolean;
}
const USUAL: Berth = { from: 4.5, wide: 1.8, ahead: 0 },
  WARNED = 1.9,
  FORCE = 3.2;
export const aside = (
  x: number,
  y: number,
  { x: rx, y: ry, vx, vy, berth = USUAL }: Rush,
): [x: number, y: number] | null => {
  const speed = Math.hypot(vx, vy);
  if (speed < berth.from) return null;
  const ux = vx / speed,
    uy = vy / speed,
    dx = x - rx,
    dy = y - ry,
    along = dx * ux + dy * uy,
    off = dy * ux - dx * uy;
  if (along < -0.5 || along > Math.max(berth.ahead, speed * WARNED) || Math.abs(off) > berth.wide) return null;
  const side = (off < 0 ? -1 : 1) * FORCE * (1.3 - Math.abs(off) / berth.wide);
  return [-uy * side, ux * side];
};
