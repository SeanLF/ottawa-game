export const FOOT = 2.7,
  STREET = 4.5;
const MOST = 3.6,
  HARD = 40;
const RINGS = [0.45, 0.85],
  ROUND = 8,
  SHARE = 0.34,
  LOWEST = 0.5;

export type Under = "lawn" | "foot" | "street";
export const MARK: Record<Under, number> = { lawn: 0, foot: 0.25, street: 0.5 };

export const underOf = (
  x: number,
  y: number,
  reach: number,
  road: number,
  water: boolean,
  room: (x: number, y: number) => number,
): Under => {
  if (road < reach) return "street";
  if (room(x, y) < HARD) return "foot";
  if (water) return "lawn";
  for (const ring of RINGS)
    for (let k = 0; k < ROUND; k += 1) {
      const a = (k / ROUND) * Math.PI * 2,
        u = x + Math.cos(a) * reach * ring,
        v = y + Math.sin(a) * reach * ring;
      if (u >= 0 && v >= 0 && u < 128 && v < 128 && room(u, v) < HARD) return "foot";
    }
  return "lawn";
};
export const liftOf = (mark: number, high: number, base: number): number => {
  const clear = mark >= MARK.street ? STREET : mark >= MARK.foot ? FOOT : 0;
  return clear
    ? Math.min(MOST, high * (base < 0.12 ? LOWEST : SHARE), Math.max(0, (clear - base * high) / (1 - base)))
    : 0;
};
