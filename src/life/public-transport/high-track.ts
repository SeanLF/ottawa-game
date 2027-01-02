import { BRIDGE, GROUND } from "./timetable.ts";

const STEP = 2,
  FAR = 60,
  UNDER = 2.1;
export interface Way {
  kind: (s: number) => number;
  over: (s: number) => number | null;
}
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
