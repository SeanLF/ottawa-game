import type { Order } from "../folk";
import { shore } from "../player/shore.ts";

interface Swimmer { x: number; y: number; z: number; face: number; size: number }
export interface Water { /** The height of the water at a spot, or null where it is dry, frozen or under a bridge that he stands on. */ level: (x: number, y: number, z: number) => number | null; dry: (x: number, y: number) => boolean; /** How tall somebody is at size one. */ tall: (p: Swimmer) => number; now: () => number }
interface Goal { x: number; y: number; t: number }
const PACE = 0.95, HEAD = 0.3, /** From so many metres before the bank he comes out of the water. */ RISES = 1.4, STEP = 0.1, LONGEST = 80;
/** How deep somebody stands in the water who is so far from the bank: up to his neck, and at the bank not at all. */
export const deepAt = (tall: number, far: number): number => -(tall - HEAD) * Math.min(1, Math.max(0, far / RISES));
/** Whoever has fallen into the water swims to the nearest bank, whatever else he was told, and is the city's again on dry ground. */
export const swims = <P extends Swimmer>(water: Water) => {
  const goals = new WeakMap<P, Goal | null | undefined>();
  return {
    in: (p: P): boolean => water.level(p.x, p.y, p.z) !== null,
    /** He fell in, or got out of something that floats. */
    soaks: (p: P): void => { if (!goals.has(p)) goals.set(p, undefined); },
    order: (p: P, order: Order | null): Order | null => {
      if (!goals.has(p)) return order;
      const level = water.level(p.x, p.y, p.z);
      if (level === null) { goals.delete(p); return order; }
      const t = water.now();
      let goal = goals.get(p);
      if (goal === undefined) { const to = shore(p.x, p.y, (x, y) => water.level(x, y, p.z) !== null, water.dry, LONGEST); goals.set(p, (goal = to && { x: to[0], y: to[1], t })); }
      if (!goal) return { act: "stand", pace: 0, high: deepAt(water.tall(p), RISES), keep: true };
      const dx = goal.x - p.x, dy = goal.y - p.y, far = Math.hypot(dx, dy) || 1, go = Math.min(far, PACE * p.size * Math.min(STEP, Math.max(0, t - goal.t)));
      goal.t = t;
      Object.assign(p, { x: p.x + (dx / far) * go, y: p.y + (dy / far) * go, z: level });
      return { act: "walk", pace: PACE * p.size, to: [dx, dy], keep: true, high: deepAt(water.tall(p), far) };
    },
  };
};
export type Swims = ReturnType<typeof swims>;
