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
const SWIFT = { strong: 170, handheld: 55 },
  ABOVE = 25,
  LANDS = 110,
  NEARLY = 15;
export const passing = (v: number, lift: number, on: keyof typeof SWIFT = "strong"): boolean =>
  lift > ABOVE && v > SWIFT[on];
export const borrows = (v: number, lift: number): boolean => lift > NEARLY || v > LANDS;
export const flight = { far: false, swift: false };
export const farFrom = (x: number, y: number, me: Spot, goal: Spot | null): number =>
  Math.min(Math.hypot(x - me.x, y - me.y), goal ? Math.hypot(x - goal.x, y - goal.y) : Infinity);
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
export interface Rule<K> {
  away: (k: K) => number;
  need: (k: K) => boolean;
  forget: number;
  most: number;
  gap: number;
}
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
