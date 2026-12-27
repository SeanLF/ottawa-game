import type { Icy } from "../../player/glide.ts";

export const isHill = (model: string): boolean => model === "snow_slides";
/** Where a hill stands: the middle of its upper edge, and which way the slides go down. */
export interface Site {
  x: number;
  y: number;
  turn: number;
}
export type Ground = (x: number, y: number) => number | null;
/** In metres: `u` runs down the slides from their upper edge, `v` to the left of that. Four lanes side by side, and to their right the steps back up. */
export const HILL = {
  high: 5,
  lanes: [-3.75, -1.25, 1.25, 3.75],
  half: 1.25,
  wall: 0.45,
  back: -3,
  end: 34,
  sides: [-8.3, 5.35],
  steps: { mid: -7.15, half: 1, out: -6.05, steep: 0.46 },
  edge: 0.65,
  rim: 0.7,
} as const;
const STEEP = 0.36,
  ROUND = 2,
  JOINS = [11, 20],
  STOPS = [21, 27];
const soft = (a: number, b: number, x: number): number => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  },
  mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const near = (v: number): number =>
  HILL.lanes.reduce((best, m) => (Math.abs(v - m) < Math.abs(v - best) ? m : best), HILL.lanes[0] as number);
const falls = (u: number): number => (u <= 0 ? 0 : u < ROUND ? (STEEP * u * u) / (2 * ROUND) : STEEP * (u - ROUND / 2));
export const hillAt = ({ x: x0, y: y0, turn }: Site, ground: Ground) => {
  const c = Math.cos(turn),
    s = Math.sin(turn),
    out = (u: number, v: number): [x: number, y: number] => [x0 + c * u - s * v, y0 + s * u + c * v],
    into = (x: number, y: number): [u: number, v: number] => [(x - x0) * c + (y - y0) * s, (y - y0) * c - (x - x0) * s];
  const foot = ground(x0, y0);
  if (foot === null) return null;
  const peak = foot + HILL.high,
    {
      sides: [right, left],
      back,
      end,
      edge,
      rim,
      wall,
      half,
      steps,
    } = HILL,
    /** The border itself belongs to it, however the numbers round. */ rimmed = edge + 1e-4;
  const lane = (u: number, g: number): number => mix(peak - falls(u), g + 0.12, soft(JOINS[0], JOINS[1], u));
  /** How high the snow is there, over the sea like the ground. */
  const snow = (u: number, v: number, g: number): number => {
    const d = Math.abs(v - near(v)),
      berm = wall * soft(half - 0.42, half - 0.06, d) * soft(0, 1.5, u) * (1 - soft(27, 30, u)),
      slope = lane(u, g) + berm,
      stair = peak - steps.steep * Math.max(0, u);
    const rail = Math.max(u < back + 0.7 ? rim : 0, u < 0.4 && v > left - 0.6 ? rim : 0, v < right + 0.35 ? rim : 0);
    if (u < 0) return peak + rail;
    if (v >= steps.out + 0.6) return slope;
    const way =
      Math.max(g, stair) + (stair > g ? 0.38 * soft(steps.half - 0.08, steps.half + 0.1, Math.abs(v - steps.mid)) : 0);
    return Math.max(way, v > steps.out ? slope - (steps.out + 0.6 - v) * 3 : g);
  };
  const top = (x: number, y: number): number | null => {
    const [u, v] = into(x, y);
    if (u < back - rimmed || u > end + rimmed || v < right - rimmed || v > left + rimmed) return null;
    const g = ground(x, y);
    if (g === null) return null;
    const a = Math.max(back, Math.min(end, u)),
      b = Math.max(right, Math.min(left, v)),
      off = Math.min(1, Math.max(Math.abs(u - a), Math.abs(v - b)) / edge),
      h = Math.max(g + 0.02, snow(a, b, g));
    return mix(h, g - 0.05, off);
  };
  /** The ice of the lane there. */
  const ice = (x: number, y: number): Icy | null => {
    const [u, v] = into(x, y),
      mid = near(v);
    if (u < 0.15 || u > end - 1 || Math.abs(v - mid) >= half) return null;
    const [ax, ay] = out(u, mid),
      [bx, by] = out(u + 0.5, mid),
      a = ground(ax, ay),
      b = ground(bx, by);
    return a === null || b === null
      ? null
      : {
          way: turn,
          steep: (lane(u, a) - lane(u + 0.5, b)) / 0.5,
          rough: mix(0.05, 0.55, soft(STOPS[0], STOPS[1], u)),
          mid: v - mid,
        };
  };
  return { peak, out, into, top, ice };
};
export type Hill = NonNullable<ReturnType<typeof hillAt>>;
/** Walls along its high sides, as the player asks for them: from, to, how thick, how high, from where, and that they are no fence. Nobody walks into the snow or steps off the top. */
export const wallsOf = ({ out, top }: Hill, ground: Ground): number[] => {
  const {
      back,
      end,
      sides: [right, left],
    } = HILL,
    round: [u: number, v: number][] = [];
  for (let u = end; u > back; u -= 2) round.push([u, left]);
  round.push([back, left], [back, (left + right) / 2], [back, right]);
  for (let u = back + 2; u < end; u += 2) round.push([u, right]);
  return round.slice(1).flatMap((b, k) => {
    const [p, q] = [round[k], b].map(([u, v]) => {
        const [x, y] = out(u, v),
          g = ground(x, y) ?? 0;
        return { x, y, g, h: top(x, y) ?? g };
      }),
      low = Math.min(p.g, q.g) - 0.3;
    return Math.min(p.h - p.g, q.h - q.g) < 1
      ? []
      : [p.x, p.y, q.x, q.y, 0.01, Math.max(p.h, q.h) + 0.6 - low, low, -1];
  });
};
