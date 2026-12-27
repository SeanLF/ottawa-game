import { alarm } from "../traffic/alarm.ts";
import type { Order, Person } from "../people/folk";
import { uni } from "../core/core";

const RUNS = 3.4,
  CALMS = 25,
  SAFE = 95;
const all = new WeakMap<Person, { x: number; y: number; t: number }>();
/** Somebody who left his car or bicycle in fright: he runs from the place until he is far off or it has been quiet for a while. */
export const runaway = {
  from: (p: Person, { x, y }: { x: number; y: number }): void => {
    all.set(p, { x, y, t: uni.uT.value });
  },
  of: (p: Person): Order | null => {
    const from = all.get(p);
    if (!from) return null;
    if (
      uni.uT.value - Math.max(from.t, alarm.latest()?.t ?? -1e9) > CALMS ||
      Math.hypot(p.x - from.x, p.y - from.y) > SAFE
    ) {
      all.delete(p);
      return null;
    }
    return { act: "jog", pace: RUNS * (0.9 + 0.25 * ((p.own * 0.618) % 1)), from };
  },
};
