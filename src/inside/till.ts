import type { Guest } from "./guests.ts";
import type { Put } from "./furnish.ts";

const TILLS = new Set(["till", "counter_till"]), REACH = 1.9, KEEPER = 1, SAME = 1.5;
/** Seen from the till: how far to its left, and how far before it (positive) or behind it. */
const from = (p: Put, x: number, y: number): [number, number] => { const dx = x - p.x, dy = y - p.y, c = Math.cos(p.turn), s = Math.sin(p.turn); return [-dx * s + dy * c, dx * c + dy * s]; };
/** The nearest till that he stands before and looks at, with somebody behind it; what is behind it says whose shop it is. */
export const tillAt = (puts: readonly Put[], people: readonly Guest[], me: { x: number; y: number; z: number; look: number }): Guest | null => {
  let best: Guest | null = null, least = REACH;
  for (const p of puts) {
    if (!TILLS.has(p.id) || Math.abs(p.z - me.z) > SAME) continue;
    const far = Math.hypot(p.x - me.x, p.y - me.y);
    if (far >= least || from(p, me.x, me.y)[1] < 0 || (p.x - me.x) * Math.cos(me.look) + (p.y - me.y) * Math.sin(me.look) < far * 0.5) continue;
    const keeper = people.find((g) => { const [side, out] = from(p, g.x, g.y); return Math.abs(g.z - p.z) < SAME && Math.abs(side) < KEEPER && out < 0 && out > -1.3; });
    if (keeper) { best = keeper; least = far; }
  }
  return best;
};
