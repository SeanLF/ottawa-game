import { BRIDGE, GROUND } from "./timetable.ts";

/** Metres: how finely and how far he looks along the way, and how high a deck lies at least over a way that goes under it. */
const STEP = 2,
  FAR = 60,
  UNDER = 2.1;
export interface Way {
  /** What the route says of the way at `s`. */ kind: (
    s: number,
  ) => number /** How far the deck lies over the ground there, or null without one. */;
  over: (s: number) => number | null;
}
/** Whether the way at `s` runs over the deck. A route says BRIDGE for the span alone, but a wide deck goes on behind it, high over the ground: there the way stays on the deck as long as it comes from the span without a gap. A way under a bridge never meets the span. */
export const high = ({ kind, over }: Way, s: number): boolean => {
  const own = kind(s);
  if (own !== GROUND) return own === BRIDGE;
  const lies = over(s);
  if (lies === null || lies < UNDER) return false;
  for (const way of [-1, 1])
    for (let d = STEP; d <= FAR; d += STEP) {
      const at = s + way * d;
      if (over(at) === null) break;
      if (kind(at) === BRIDGE) return true;
    }
  return false;
};
