import type { Put } from "./furnish.ts";
import type { Guest } from "./guests.ts";

const TILLS = new Set(["till", "counter_till"]),
  COUNTER = new Set([...TILLS, "bar", "counter_hot", "glass_counter"]),
  REACH = 1.9,
  KEEPER = 1,
  SAME = 1.5,
  JOINED = 0.3,
  LONGEST = 12;
export interface Stands {
  x: number;
  y: number;
  z: number;
  look: number;
}
const from = (p: Put, x: number, y: number): [number, number] => {
  const dx = x - p.x,
    dy = y - p.y,
    c = Math.cos(p.turn),
    s = Math.sin(p.turn);
  return [-dx * s + dy * c, dx * c + dy * s];
};
const ends = (till: Put, puts: readonly Put[]): [number, number] => {
  const all = puts.flatMap((p): [number, number][] => {
    if (!COUNTER.has(p.id) || Math.abs(p.z - till.z) > SAME || Math.cos(p.turn - till.turn) < 0.99) return [];
    const [side, out] = from(till, p.x, p.y);
    return Math.abs(out) < p.d ? [[side - p.w / 2, side + p.w / 2]] : [];
  });
  let low = -till.w / 2,
    high = till.w / 2;
  for (const [a, b] of all.toSorted((p, q) => p[0] - q[0])) if (a <= high + JOINED) high = Math.max(high, b);
  for (const [a, b] of all.toSorted((p, q) => q[1] - p[1])) if (b >= low - JOINED) low = Math.min(low, a);
  return [low, high];
};
const keeperOf = (p: Put, people: readonly Guest[]): Guest | undefined =>
  people.find((g) => {
    const [side, out] = from(p, g.x, g.y);
    return Math.abs(g.z - p.z) < SAME && Math.abs(side) < KEEPER && out < 0 && out > -1.3;
  });
export const tillAt = (puts: readonly Put[], people: readonly Guest[], me: Stands): Guest | null => {
  let best: Guest | null = null,
    least = Infinity;
  for (const p of puts) {
    if (!TILLS.has(p.id) || Math.abs(p.z - me.z) > SAME || Math.hypot(p.x - me.x, p.y - me.y) > LONGEST) continue;
    const [side, out] = from(p, me.x, me.y);
    if (out < 0 || out >= REACH) continue;
    const [low, high] = ends(p, puts),
      u = Math.max(low, Math.min(high, side)),
      far = Math.hypot(side - u, out),
      x = p.x - Math.sin(p.turn) * u,
      y = p.y + Math.cos(p.turn) * u,
      much = far + Math.abs(side) / 100;
    if (far >= REACH || much >= least || (x - me.x) * Math.cos(me.look) + (y - me.y) * Math.sin(me.look) < far * 0.5)
      continue;
    const keeper = keeperOf(p, people);
    if (keeper) {
      best = keeper;
      least = much;
    }
  }
  return best;
};
export const greets = (puts: readonly Put[], people: readonly Guest[], me: Stands): Guest | null => {
  for (const p of puts)
    if (TILLS.has(p.id) && Math.abs(p.z - me.z) < SAME && from(p, me.x, me.y)[1] > 0) {
      const keeper = keeperOf(p, people);
      if (keeper) return keeper;
    }
  return null;
};
