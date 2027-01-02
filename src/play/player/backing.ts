const LATE = 0.7,
  LEAST = 0.6;
export const backing = (since: number, ahead: number, dt: number): number =>
  ahead < -LEAST ? Math.min(LATE, since + dt) : ahead > 0.1 ? 0 : since;
export const looksBack = (since: number): number => (since >= LATE ? Math.PI : 0);
export const heading = (vx: number, vy: number, face: number): number => {
  const way = Math.cos(face) * vx + Math.sin(face) * vy < 0 ? -1 : 1;
  return Math.atan2(vy * way, vx * way);
};
