import type { Side } from "./gait.ts";

/** One turn on the spot: `t` from 0 to 1, where his feet pointed when it began and how far they go, to the left above 0. */
interface Turn {
  side: Side;
  t: number;
  from: number;
  by: number;
}
export interface Feet {
  faces: number;
  turn: Turn | null;
}
/** How far aside he looks, in radians, before he takes a step, and how far his feet may be left behind at all. */
export interface Loose {
  over: number;
  most: number;
}
export const LOOSE: Loose = { over: 0.9, most: 1.7 },
  /** What he holds points where his hips do. */ FIRM: Loose = { over: 0.35, most: 0.7 };
/** How much of the turn is done at each recorded picture, from 0 to 1. While a foot stands on the ground it only holds if his hips follow this. */
export type Curves = Readonly<Record<Side, readonly number[]>>;

const SECONDS = 0.8,
  LATE = 1.3,
  HASTE = 2,
  LEAST = 0.2,
  MOST = 2.6;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const along = (curve: readonly number[], t: number): number => {
  const x = t * (curve.length - 1),
    low = Math.min(curve.length - 2, Math.floor(x));
  return curve[low] + (curve[low + 1] - curve[low]) * (x - low);
};
/** The next moment of someone who stands. `ready` is false while he still comes to rest. */
export const planted = (
  { faces, turn }: Feet,
  goal: number,
  { over, most }: Loose,
  ready: boolean,
  curves: Curves,
  dt: number,
): Feet => {
  let now = turn && turn.t < 1 ? turn : null,
    to = faces;
  const off = wrap(goal - faces);
  if (!now && !turn && ready && Math.abs(off) > over)
    now = { side: off > 0 ? "left" : "right", t: 0, from: faces, by: off };
  if (now) {
    /** He ends where he looks by then, but does not turn back half way. */
    const sign = now.side === "left" ? 1 : -1,
      by = sign * Math.min(MOST, Math.max(LEAST, sign * (now.by + wrap(goal - now.from - now.by))));
    now = { ...now, by, t: Math.min(1, now.t + (dt / SECONDS) * (1 + HASTE * Math.max(0, Math.abs(off) - LATE))) };
    to = now.from + by * along(curves[now.side], now.t);
  }
  const left = wrap(goal - to),
    drags = Math.sign(left) * Math.max(0, Math.abs(left) - most);
  return { faces: wrap(to + drags), turn: now && { ...now, from: now.from + drags } };
};
