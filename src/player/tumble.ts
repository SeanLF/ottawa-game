import type { Thrown } from "../physics/fallen.ts";

/** Something has thrown him: he flies, slides, lies for a moment and gets up again. All as a function of the time since then. */
export interface Tumble {
  /** What the physics throws him with. Without it he falls as this file says. */ thrown?: Thrown;
  t: number;
  lies: number;
  way: number;
  vx: number;
  vy: number;
  ground: number | null /** Seconds that he needs to get up, and whether he has begun. */;
  rises: number;
  up: boolean /** It was a car or a truck and no stumble: he takes his time. */;
  hard: boolean;
}
const DOWN = 0.32,
  RISES = 0.75,
  SLIDES = 3.4,
  STAYS = { from: 0.5, each: 0.07, most: 1.4 },
  HARD = 6;
export const thrown = (vx: number, vy: number, lies?: number): Tumble => {
  const fast = Math.hypot(vx, vy);
  return {
    t: 0,
    lies: lies ?? Math.min(STAYS.most, STAYS.from + fast * STAYS.each),
    way: Math.atan2(vy, vx),
    vx,
    vy,
    ground: null,
    rises: RISES,
    up: false,
    hard: fast > HARD,
  };
};
/** He may get up now. */
export const rises = (f: Tumble): void => {
  f.lies = Math.min(f.lies, f.t - (f.ground ??= f.t));
};
/** For how long he has been getting up, or null when he has not begun. */
export const since = (f: Tumble | null): number | null =>
  f && f.ground !== null && f.t >= f.ground + f.lies ? f.t - f.ground - f.lies : null;
/** One step; `air` while he has not come down yet. Says whether it goes on. */
export const tumbles = (f: Tumble, air: boolean, dt: number): boolean => {
  f.t += dt;
  if (!air) {
    f.ground ??= f.t;
    const less = Math.exp(-SLIDES * dt);
    f.vx *= less;
    f.vy *= less;
  }
  return f.ground === null || f.t < f.ground + f.lies + f.rises;
};
const smooth = (k: number): number => {
  const c = Math.min(1, Math.max(0, k));
  return c * c * (3 - 2 * c);
};
/** How flat he lies: 0 on his feet, 1 on the ground. */
export const flat = (f: Tumble | null): number => (f ? smooth(f.t / DOWN) * (1 - gets(f)) : 0);
/** How far he has got up again. */
export const gets = (f: Tumble | null): number => {
  const age = since(f);
  return f && age !== null ? smooth(age / f.rises) : 0;
};
