/** Ice that carries whoever steps on it: `way` is down the lane in radians, `steep` how many metres it falls a metre, `rough` how much it brakes, `mid` how far to his right the middle of the lane is. */
export interface Icy {
  way: number;
  steep: number;
  rough: number;
  mid: number;
}
/** Whoever builds a slide says here where its ice is. */
export const icy: {
  at: (x: number, y: number) => Icy | null /** The way he slides there at the moment. */;
  rides: number | null;
} = { at: () => null, rides: null };
/** The recorded slide begins at a run; from this second of it on he sits. */
export const SEATED = 0.57;
const PULL = 9.81,
  AIR = 0.012,
  SLIPS = 0.14,
  PUSH = 1.2,
  OVER = 0.45,
  TURNS = 0.12,
  KEEPS = 0.22;
/** Flat ice can be walked on; where it is steep nobody stays on his feet. */
export const slips = ({ steep }: Icy, glides: number): boolean => glides > 0 || steep > SLIPS;
/** His speed a moment later in m/s: the slope pulls, the ice and the air brake. 0 when he has stopped. */
export const glide = (v: number, { steep, rough }: Icy, dt: number): number => {
  const from = Math.max(v, steep > SLIPS ? PUSH : 0),
    to = from + (PULL * (steep - rough) - AIR * from * from) * dt;
  return to < OVER && steep <= SLIPS ? 0 : to;
};
/** He leans a little to where he wants, and the walls of the lane bring him back to its middle. `side` is 1 to the right. */
export const heads = ({ way, mid }: Icy, side: number): number =>
  way - Math.max(-KEEPS, Math.min(KEEPS, mid * 0.18)) - side * TURNS;
