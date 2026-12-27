import type { Spot } from "./route.ts";

export interface Level {
  ground: number;
  deck: number | null;
}
export interface Ride {
  at: Spot[];
  z: number[];
  far: Float64Array;
  when: Float64Array;
  face: Float64Array;
  long: number;
  lasts: number;
}
export interface Seat {
  x: number;
  y: number;
  z: number;
  face: number;
  speed: number;
  s: number;
}
const BEHIND = 5,
  AHEAD = 34,
  SWING = 2.6,
  SHARE = 0.65,
  SPIN = 6.5,
  SHORT = 1.6,
  LONG = 4,
  USUAL = 2.5,
  FROM = 200,
  TWIST = 0.12,
  HOLD = 0.7,
  SLOW = 0.14,
  BRAKE = 0.3,
  EASE = 5;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Septic smoothstep: speed, push and the change of push are all zero at both ends. */
export const gentle = (t: number): number => {
  const u = clamp(t, 0, 1);
  return u ** 4 * (35 - 84 * u + 70 * u * u - 20 * u ** 3);
};
export const lasting = (long: number, turned = 0): number =>
  clamp(USUAL + 0.55 * Math.log(Math.max(1, long) / FROM) + TWIST * turned, SHORT, LONG);
/** Ground or bridge deck for every point, so that the whole way climbs and falls as little as possible. */
export const heights = (levels: readonly Level[], from: number | null = null): number[] => {
  const sums: number[][] = [],
    came: number[][] = [],
    at = levels.map(({ ground, deck }) => (deck === null ? [ground] : [ground, deck]));
  at.forEach((now, k) => {
    const before = at[k - 1];
    sums.push(now.map(() => Infinity));
    came.push(now.map(() => 0));
    now.forEach((z, i) => {
      if (!before) {
        sums[k][i] = from === null ? 0 : Math.abs(z - from);
        return;
      }
      before.forEach((y, j) => {
        const sum = sums[k - 1][j] + Math.abs(z - y);
        if (sum < sums[k][i]) {
          sums[k][i] = sum;
          came[k][i] = j;
        }
      });
    });
  });
  if (!at.length) return [];
  const out = new Array<number>(at.length),
    ends = sums[sums.length - 1];
  let i = ends.indexOf(Math.min(...ends));
  for (let k = at.length - 1; k >= 0; k -= 1) {
    out[k] = at[k][i];
    i = came[k][i];
  }
  return out;
};
const levelled = (all: readonly number[], behind: number, ahead: number): number[] => {
  const sums = [0],
    n = all.length;
  for (const v of all) sums.push(sums[sums.length - 1] + v);
  return all.map((_, k) => {
    const a = Math.max(0, k - behind),
      b = Math.min(n - 1, k + ahead);
    return (sums[b + 1] - sums[a]) / (b - a + 1);
  });
};
/** The view looks where the street goes on average from just behind to well ahead, so it turns before the corner. Time is shared out along the way: every metre gets some, and every bit of turning gets more. */
export const ride = (at: Spot[], z: readonly number[]): Ride => {
  const n = at.length,
    far = new Float64Array(n),
    when = new Float64Array(n),
    way = new Array<number>(n).fill(0);
  for (let k = 1; k < n; k += 1) {
    const dx = at[k].x - at[k - 1].x,
      dy = at[k].y - at[k - 1].y,
      to = Math.atan2(dy, dx),
      was = way[k - 1];
    far[k] = far[k - 1] + Math.hypot(dx, dy);
    way[k] = k === 1 ? to : was + Math.atan2(Math.sin(to - was), Math.cos(to - was));
    if (k === 1) way[0] = to;
  }
  const face = Float64Array.from(levelled(way, BEHIND, AHEAD)),
    long = far[n - 1];
  let turned = 0;
  for (let k = 1; k < n; k += 1) turned += Math.abs(face[k] - face[k - 1]);
  const lasts = lasting(long, turned),
    share = Math.min(SHARE, turned / SWING / lasts);
  for (let k = 1; k < n; k += 1)
    when[k] =
      when[k - 1] +
      ((1 - share) * (far[k] - far[k - 1])) / (long || 1) +
      (turned ? (share * Math.abs(face[k] - face[k - 1])) / turned : 0);
  for (let k = 1; k < n; k += 1) when[k] /= when[n - 1] || 1;
  return { at, z: levelled(z, 4, 4), far, when, face, long, lasts };
};
const find = (all: Float64Array, v: number): [number, number] => {
  let lo = 0,
    hi = all.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (all[mid] <= v) lo = mid;
    else hi = mid;
  }
  return [lo, clamp((v - all[lo]) / (all[hi] - all[lo] || 1), 0, 1)];
};
/** Where we are at a moment of the ride. With `trim` the ride ends earlier: decided at `from` metres, what is left of the way shrinks so that it ends at `end`. */
export const seat = (
  { at, z, far, when, face, lasts }: Ride,
  t: number,
  trim: { from: number; end: number } | null = null,
): Seat => {
  const last = at.length - 1,
    of = (all: ArrayLike<number>, k: number, p: number) => all[k] + (all[Math.min(k + 1, last)] - all[k]) * p;
  const place = (u: number): number => {
      const v = of(far, ...find(when, gentle(u)));
      return trim ? trim.from + ((v - trim.from) * (trim.end - trim.from)) / (far[last] - trim.from || 1) : v;
    },
    a = Math.max(0, t - 0.004),
    b = Math.min(1, t + 0.004),
    s = place(t),
    [k, p] = find(far, s),
    here = at[k],
    next = at[Math.min(k + 1, last)];
  return {
    x: here.x + (next.x - here.x) * p,
    y: here.y + (next.y - here.y) * p,
    z: of(z, k, p),
    face: of(face, k, p),
    speed: (place(b) - place(a)) / ((b - a) * lasts),
    s,
  };
};
/** The view follows the street, but never faster than an eye can. */
export const follow = (now: number, want: number, dt: number): number => {
  const off = Math.atan2(Math.sin(want - now), Math.cos(want - now));
  return now + clamp(off, -SPIN * dt, SPIN * dt);
};
/** How fast the clock of the ride runs: it slows down on the last part while the place we go to is not there yet, and never stops. */
export const clock = (
  t: number,
  pace: number,
  ready: boolean,
  lasts: number,
  dt: number,
): [t: number, pace: number] => {
  const goal = ready ? 1 : clamp((HOLD - t) / BRAKE, SLOW, 1),
    next = goal + (pace - goal) * Math.exp(-EASE * dt);
  return [Math.min(1, t + (next * dt) / lasts), next];
};
