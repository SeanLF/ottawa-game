import type { Order } from "../../../life/people/person.ts";
import { shore } from "../../../play/player/shore.ts";

interface Swimmer {
  x: number;
  y: number;
  z: number;
  face: number;
  size: number;
}
export interface Water {
  level: (x: number, y: number, z: number) => number | null;
  dry: (x: number, y: number) => boolean;
  bank: (x: number, y: number) => number | null;
  tall: (p: Swimmer) => number;
  now: () => number;
}
interface Goal {
  x: number;
  y: number;
  t: number;
  up: number;
}
const PACE = 0.95,
  HEAD = 0.3,
  RISES = 1.4,
  STEP = 0.1,
  LONGEST = 80,
  FINE = 0.25;
export const deepAt = (tall: number, far: number): number => -(tall - HEAD) * Math.min(1, Math.max(0, far / RISES));
export const swims = <P extends Swimmer>(water: Water) => {
  const goals = new WeakMap<P, Goal | null | undefined>();
  const bankOf = (p: P, level: number): Omit<Goal, "t"> | null => {
    const wet = (x: number, y: number): boolean => water.level(x, y, p.z) !== null,
      to = shore(p.x, p.y, wet, water.dry, LONGEST);
    if (!to) return null;
    const dx = to[0] - p.x,
      dy = to[1] - p.y,
      far = Math.hypot(dx, dy) || 1;
    let s = 0;
    const on = (d: number): boolean => wet(p.x + (dx / far) * d, p.y + (dy / far) * d);
    while (s < far && on(s)) s += FINE;
    for (let step = FINE / 2; step > 0.005; step /= 2) if (!on(s - step)) s -= step;
    const k = Math.min(1, s / far),
      x = p.x + dx * k,
      y = p.y + dy * k;
    return { x, y, up: Math.max(0, (water.bank(x, y) ?? level) - level) };
  };
  return {
    treads: (p: P): number | null => (water.level(p.x, p.y, p.z) === null ? null : deepAt(water.tall(p), RISES)),
    in: (p: P): boolean => water.level(p.x, p.y, p.z) !== null,
    soaks: (p: P): void => {
      if (!goals.has(p)) goals.set(p, undefined);
    },
    order: (p: P, order: Order | null): Order | null => {
      if (!goals.has(p)) return order;
      const level = water.level(p.x, p.y, p.z);
      if (level === null) {
        const out = goals.get(p);
        goals.delete(p);
        if (out) p.z += out.up;
        return order;
      }
      const t = water.now();
      let goal = goals.get(p);
      if (goal === undefined) {
        const to = bankOf(p, level);
        goals.set(p, (goal = to && { ...to, t }));
      }
      if (!goal) return { act: "stand", pace: 0, high: deepAt(water.tall(p), RISES), keep: true };
      const dx = goal.x - p.x,
        dy = goal.y - p.y,
        far = Math.hypot(dx, dy) || 1,
        go = Math.min(far, PACE * p.size * Math.min(STEP, Math.max(0, t - goal.t)));
      goal.t = t;
      Object.assign(p, { x: p.x + (dx / far) * go, y: p.y + (dy / far) * go, z: level });
      return {
        act: "walk",
        pace: PACE * p.size,
        to: [dx, dy],
        keep: true,
        high: deepAt(water.tall(p), far) + goal.up * (1 - Math.min(1, far / RISES)),
      };
    },
  };
};
export type Swims<P extends Swimmer> = ReturnType<typeof swims<P>>;
