export interface Loose {
  x: number;
  y: number;
  vx: number;
  vy: number;
  high: number;
  pitch: number;
}
const DIG = 0.14,
  DRAG = 13,
  FLIP = 1.15,
  BACK = 1.75,
  HOME = 2.8,
  smooth = (t: number): number => {
    const u = Math.max(0, Math.min(1, t));
    return u * u * (3 - 2 * u);
  };
export const loose = (x: number, y: number, vx: number, vy: number): Loose => ({ x, y, vx, vy, high: 0, pitch: 0 });
export const away = (b: Loose, since: number, home: { x: number; y: number }, dt: number): void => {
  const v = Math.hypot(b.vx, b.vy),
    kept = v > DRAG * dt ? 1 - (DRAG * dt) / v : 0,
    u = Math.max(0, Math.min(1, (since - DIG) / (FLIP - DIG)));
  b.vx *= kept;
  b.vy *= kept;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.pitch = since < DIG ? (-0.42 * since) / DIG : -0.42 * (1 - u) - Math.PI * 2 * smooth(u);
  b.high = 0.62 * 4 * u * (1 - u) + 0.16 * Math.abs(Math.sin(u * Math.PI * 3)) * (1 - u);
  if (since <= BACK) return;
  const left = Math.max(dt, HOME - since),
    k = since >= HOME ? 1 : Math.min(1, (2 * dt) / left);
  b.x += (home.x - b.x) * k;
  b.y += (home.y - b.y) * k;
};
