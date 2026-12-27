export interface Spot {
  x: number;
  y: number;
}
const PASSES = 2.5,
  FANS = 0.75,
  NARROW = 0.25,
  OPENS = 8,
  ALONG = 0.35,
  AWAY = 2.8,
  DEEP = 1.6,
  SIDE = 3.4,
  PAST = 0.75;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** How far off he seems to one of them. Whoever came for him leaves him only for somebody who all but walks into its arms. */
export const tempts = (far: number, his: boolean): number => (his ? Math.min(far, PASSES) : far * 0.9);
/** They do not queue: each keeps to its own side of the way and they close in on him like a fan. `way` leads round the houses, `straight` is where he is. `lot` is its own number from 0 to 1. */
export const fanned = (way: number, straight: number, far: number, lot: number): number =>
  way + (lot * 2 - 1) * Math.min(1, far / OPENS) * (Math.abs(wrap(way - straight)) < ALONG ? FANS : NARROW);
/** Behind him, seen from what somebody runs from: there he is between them. `null` when the way there leads past it. */
export const refuge = (one: Spot, from: Spot, him: Spot, lot: number): Spot | null => {
  const dx = him.x - from.x,
    dy = him.y - from.y,
    far = Math.hypot(dx, dy) || 1,
    deep = AWAY + DEEP * lot,
    side = (((lot * 7) % 1) - 0.5) * SIDE,
    x = him.x + (dx / far) * deep - (dy / far) * side,
    y = him.y + (dy / far) * deep + (dx / far) * side;
  const goes = Math.atan2(y - one.y, x - one.x),
    danger = Math.atan2(from.y - one.y, from.x - one.x);
  return Math.abs(wrap(goes - danger)) < PAST &&
    Math.hypot(from.x - one.x, from.y - one.y) < Math.hypot(x - one.x, y - one.y)
    ? null
    : { x, y };
};
export interface Run {
  now: number;
  best: number;
  at: number;
}
export const NONE: Run = { now: 0, best: 0, at: -Infinity };
export const RUN = 4;
/** Hits that follow each other within `RUN` seconds; a longer pause ends the row. */
export const ran = (was: Run, t: number): Run => {
  if (t === was.at) return was;
  const now = t - was.at <= RUN ? was.now + 1 : 1;
  return { now, best: Math.max(was.best, now), at: t };
};
export const runs = ({ now, at }: Run, t: number): number => (t - at <= RUN ? now : 0);
const BACK = -0.2,
  STEPS = 1.5;
/** How far off one of them seems to somebody: behind his back he only hears it, so it seems farther. `turn` is the angle from where he looks. */
export const notices = (far: number, turn: number, wary: boolean): number =>
  wary || Math.cos(turn) > BACK ? far : far * STEPS;
const TRIES = 16,
  OUT = [0.4, 0.8, 1.2, 1.8, 2.5],
  ASIDE = 1.9;
/** Which way leads out of something that closed round it, a parked car or a hedge: the nearest open ground. `null` where it stands free or finds none. */
export const outOf = (x: number, y: number, free: (x: number, y: number) => boolean): number | null => {
  if (free(x, y)) return null;
  for (const far of OUT)
    for (let k = 0; k < TRIES; k += 1) {
      const a = (k / TRIES) * 2 * Math.PI;
      if (free(x + Math.cos(a) * far, y + Math.sin(a) * far)) return a;
    }
  return null;
};
/** It gets no further: a while to one side of the way it wants, the next time to the other. */
export const round = (straight: number, stuck: number): number => straight + (Math.floor(stuck) % 2 ? ASIDE : -ASIDE);
