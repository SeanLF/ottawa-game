import type { Aboard, Seat, Spot } from "./places.ts";

/** The heights that his poses are made for, and the four ways he sits at each: hands in his lap looking ahead, left or right, and on the phone. The first row stands. */
export const HEIGHTS = [0.32, 0.38, 0.45, 0.52, 0.6];
const WAYS = [0, 1, 0, 2, 3, 2];
export const ROWS = 1 + HEIGHTS.length * 4;
const REACH = 1.6,
  LOW = 0.1,
  HIGH = 0.85,
  TAKEN = 0.42,
  BEHIND = 0.35,
  FRONT = [0.62, 0.78, 0.95],
  ROUND = [0, 0.6, -0.6, 1.2, -1.2, 1.6, -1.6],
  EVERY = 17,
  OVER = 1.6,
  CURB = 1.2,
  FIRST = 30,
  OFF = [1.8, 2.3, 2.9],
  ALONG = [0, -0.9, 0.9, -1.8, 1.8],
  LEAPS = 0.45;
/** The seat he means: near, free, at the height of a seat above his feet, and rather before him than behind. A bus or a tram that stands there now goes before every bench, and he may be some steps away from its door: it knows itself how far. */
export const meant = (
  { x, y, z, look }: { x: number; y: number; z: number; look: number },
  seats: Iterable<Seat>,
  sat: readonly Spot[],
): Seat | null => {
  let best: Seat | null = null,
    least = REACH;
  for (const s of seats) {
    const { x: ax, y: ay } = s.on?.step ?? s,
      dx = ax - x,
      dy = ay - y,
      far = Math.hypot(dx, dy),
      up = s.z - z;
    if (
      (!s.on && far > REACH) ||
      (s.on ? Math.abs(s.on.road - z) > CURB : up < LOW || up > HIGH) ||
      sat.some((p) => Math.hypot(p.x - s.x, p.y - s.y) < TAKEN)
    )
      continue;
    const ahead = far < 0.05 ? 1 : (dx * Math.cos(look) + dy * Math.sin(look)) / far,
      cost = far + (1 - ahead) * BEHIND - (s.on ? FIRST : 0);
    if (cost < least + (1 - ahead) * 0.001) {
      best = s;
      least = cost;
    }
  }
  return best;
};
/** Where he stands when he gets up: before the seat, else beside it, else where he came from. */
export const leaves = (seat: Seat, from: Spot, open: (x: number, y: number) => boolean): [number, number] => {
  for (const turn of ROUND)
    for (const far of FRONT) {
      const x = seat.x + Math.cos(seat.face + turn) * far,
        y = seat.y + Math.sin(seat.face + turn) * far;
      if (open(x, y)) return [x, y];
    }
  return [from.x, from.y];
};
/** The part of the way that he goes on foot to a seat on a car, before he sits down. */
export const WALKS = 0.55;
/** Beside a car: on the side of its step, else on the other, a little farther on while it drives. Null where there is no ground to stand on, as in a tunnel or on a bridge. */
export const landing = (
  { mid, step, side, dx, dy, v }: Aboard,
  open: (x: number, y: number) => boolean,
): [number, number] | null => {
  const lies = -(step.x - mid.x) * dy + (step.y - mid.y) * dx,
    own = Math.abs(lies) > 0.5 ? Math.sign(lies) : side,
    at = (s: number, far: number, along: number): [number, number] => [
      mid.x + dx * (along + v * LEAPS) - dy * s * far,
      mid.y + dy * (along + v * LEAPS) + dx * s * far,
    ];
  for (const s of [own, -own])
    for (const far of OFF)
      for (const along of ALONG) {
        const to = at(s, far, along);
        if (open(...to)) return to;
      }
  return null;
};
/** Where he comes to the ground when he must, even if nothing is free there. */
export const alights = (on: Aboard, open: (x: number, y: number) => boolean): [number, number] => {
  const { mid, step, side, dx, dy, v } = on,
    lies = -(step.x - mid.x) * dy + (step.y - mid.y) * dx,
    own = Math.abs(lies) > 0.5 ? Math.sign(lies) : side;
  return landing(on, open) ?? [mid.x + dx * v * LEAPS - dy * own * OFF[0], mid.y + dy * v * LEAPS + dx * own * OFF[0]];
};
/** While it drives he gets off only when he presses twice within a few seconds. */
export const AGAIN = 4;
export const twice = (asked: number, now: number): boolean => now - asked < AGAIN;
const rowsAt = (high: number): number =>
  1 + 4 * HEIGHTS.reduce((best, h, k) => (Math.abs(h - high) < Math.abs(HEIGHTS[best] - high) ? k : best), 0);
/** The two rows between which he is after so many seconds, and how far. He is never quite still. */
export const idles = (high: number, t: number): [from: number, to: number, share: number] => {
  const k = Math.floor(t / EVERY),
    before = k ? OVER : 0,
    row = rowsAt(high),
    share = Math.min(1, (t - k * EVERY) / OVER),
    last = WAYS[(k + WAYS.length - 1) % WAYS.length],
    now = WAYS[k % WAYS.length];
  if (k > 0 && share < 1) return [row + last, row + now, share * share * (3 - 2 * share)];
  return [
    row + now,
    row + (now === 3 ? 0 : (now + 1) % 3),
    0.05 * (1 - Math.cos(((t - k * EVERY - before) / (EVERY - before)) * Math.PI * 4)),
  ];
};
export const eased = (t: number): number => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};
/** On his way to a seat: how far he has come on foot, and how far from there onto the seat. */
export interface Way extends Spot {
  foot: number;
  there: number;
}
export const onWay = (t: number, from: Spot, seat: Seat, to: Way): Way => {
  const { on } = seat,
    foot = (to.foot = on ? eased(t / WALKS) : 1),
    k = eased(on ? (t - WALKS) / (1 - WALKS) : t),
    a = on && foot < 1 ? from : (on?.step ?? from),
    b = on && foot < 1 ? on.step : seat,
    share = on && foot < 1 ? foot : k;
  to.there = k;
  to.x = a.x + (b.x - a.x) * share;
  to.y = a.y + (b.y - a.y) * share;
  return to;
};
