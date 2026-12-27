export interface Icy {
  way: number;
  steep: number;
  rough: number;
  mid: number;
}
export const icy: {
  at: (x: number, y: number) => Icy | null;
  rides: number | null;
} = { at: () => null, rides: null };
export const SEATED = 0.57;
const PULL = 9.81,
  AIR = 0.012,
  SLIPS = 0.14,
  PUSH = 1.2,
  OVER = 0.45,
  TURNS = 0.12,
  KEEPS = 0.22;
export const slips = ({ steep }: Icy, glides: number): boolean => glides > 0 || steep > SLIPS;
export const glide = (v: number, { steep, rough }: Icy, dt: number): number => {
  const from = Math.max(v, steep > SLIPS ? PUSH : 0),
    to = from + (PULL * (steep - rough) - AIR * from * from) * dt;
  return to < OVER && steep <= SLIPS ? 0 : to;
};
export const heads = ({ way, mid }: Icy, side: number): number =>
  way - Math.max(-KEEPS, Math.min(KEEPS, mid * 0.18)) - side * TURNS;
