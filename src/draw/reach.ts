export interface Spot {
  x: number;
  y: number;
}
export interface Eye extends Spot {
  vx: number;
  vy: number;
  look: number;
}
const SOON = 1.6;
export const MOST = 200;
/** In metres a second. A phone needs 48 ms for a block, and at 200 km/h two a second come. */
const SWIFT = { strong: 170, handheld: 55 },
  ABOVE = 25,
  LANDS = 110,
  NEARLY = 15;
/** So fast the blocks under him would be gone before he has seen them: the far city stands in for them. */
export const passing = (v: number, lift: number, on: keyof typeof SWIFT = "strong"): boolean =>
  lift > ABOVE && v > SWIFT[on];
/** In the air the far city counts where a block is missing. Only whoever comes in slowly to land waits for the real ground. */
export const borrows = (v: number, lift: number): boolean => lift > NEARLY || v > LANDS;
/** What a flight does to the blocks: a plane everywhere, any other flight on what is held in a hand. `far`: in the air the houses and the ground of the far city count where a block is missing, so he never hangs there waiting for one. `swift`: no new ones are fetched. */
export const flight = { far: false, swift: false };
export const farFrom = (x: number, y: number, me: Spot, goal: Spot | null): number =>
  Math.min(Math.hypot(x - me.x, y - me.y), goal ? Math.hypot(x - goal.x, y - goal.y) : Infinity);
/** The smaller, the sooner a block is fetched. Whoever is at rest also gets what lies beside and behind him, after everything in view, so that a turn finds it there. */
export const worth = (
  x: number,
  y: number,
  me: Eye,
  goal: Spot | null,
  reach: number,
  forget: number,
  idle = false,
): number => {
  if (farFrom(x, y, me, goal) > forget - 40) return Infinity;
  const dx = x - (goal ? goal.x : me.x + me.vx * SOON),
    dy = y - (goal ? goal.y : me.y + me.vy * SOON),
    far = Math.hypot(dx, dy) || 1,
    v = far * (1.15 - 0.55 * ((dx * Math.cos(me.look) + dy * Math.sin(me.look)) / far));
  return v < reach ? v : idle ? reach + far : Infinity;
};
/** Which blocks may stand. `need`: he sees at once that it is missing. `most` counts the others only as far as the needed ones leave room. */
export interface Rule<K> {
  away: (k: K) => number;
  need: (k: K) => boolean;
  forget: number;
  most: number /** So much nearer a block must be before it takes the place of another. */;
  gap: number;
}
/** Building and dropping ask the same rule. With one rule each, fifteen blocks took turns on a phone, five a second, one of them 99 times. `others`: what stands and what is on its way. */
export const takes = <K>({ away, need, forget, most, gap }: Rule<K>, others: readonly K[], k: K): boolean => {
  if (need(k)) return true;
  const far = away(k);
  return far <= forget && others.filter((o) => need(o) || away(o) <= far + gap).length < most;
};
export const drops = <K>({ away, need, forget, most }: Rule<K>, all: readonly K[]): K[] => {
  const spare = all.filter((k) => !need(k)).sort((a, b) => away(a) - away(b)),
    left = spare.filter((k) => away(k) <= forget).slice(0, Math.max(0, most - (all.length - spare.length)));
  return spare.slice(left.length);
};
