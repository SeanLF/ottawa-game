import { nearest } from "./rescue.ts";

interface Road {
  ends: readonly [number, number];
  lanes: readonly [forth: number, back: number];
  long: number;
  at: readonly number[];
  rank: number;
  wide: number;
  up: boolean;
}
export interface Kerb {
  x: number;
  y: number;
  face: number;
}
const ROOM = 0.25,
  ENDS = 5,
  STEPS = [0, 6, -6, 12, -12, 18, -18];
/** The places at the side of the nearest road for a ride this wide, on his side of it and pointing the way that side drives: the nearest first. `on`: he stands on the road himself. */
export const kerbs = (
  ways: readonly Road[],
  ids: Iterable<number>,
  him: { x: number; y: number },
  within: number,
  wide: number,
): { on: boolean; spots: Kerb[] } => {
  const hit = nearest(
    ways,
    [...ids].filter((k) => !ways[k].up && ways[k].lanes[0] + ways[k].lanes[1] > 0),
    him,
    within,
  );
  if (!hit) return { on: false, spots: [] };
  const {
      at,
      lanes: [forth, back],
      wide: lane,
      long,
    } = ways[hit.way],
    half = ((forth + back) * lane) / 2,
    goes = forth && back ? hit.left === -1 : forth > 0,
    off = Math.max(0, half - wide / 2 - ROOM) * hit.left;
  const place = (run: number): [x: number, y: number, ux: number, uy: number] => {
    for (let k = 2, past = 0; ; k += 2) {
      const dx = at[k] - at[k - 2],
        dy = at[k + 1] - at[k - 1],
        l = Math.hypot(dx, dy) || 1;
      if (run <= past + l || k + 2 >= at.length)
        return [at[k - 2] + (dx / l) * (run - past), at[k - 1] + (dy / l) * (run - past), dx / l, dy / l];
      past += l;
    }
  };
  const [mx, my] = place(hit.run);
  return {
    on: Math.hypot(him.x - mx, him.y - my) < half,
    spots: STEPS.map((by) => hit.run + by)
      .filter((run) => run > ENDS && run < long - ENDS)
      .map((run) => {
        const [x, y, ux, uy] = place(run);
        return { x: x - uy * off, y: y + ux * off, face: goes ? Math.atan2(uy, ux) : Math.atan2(-uy, -ux) };
      }),
  };
};
