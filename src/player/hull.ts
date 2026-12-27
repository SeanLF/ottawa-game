import type { Wheels } from "./move.ts";

/** A circle on the middle line of him or his ride: how far ahead of him, and how far it reaches. */
export type Round = readonly [ahead: number, reach: number];
const SLIM = 0.35;
export const ON_FOOT: readonly Round[] = [[0, SLIM]];
/** What he drives as circles from its tail to its nose. On two wheels only he and the front wheel count; anything with an engine and four is as wide as it looks. */
export const hullOf = ({ long, wide, draw }: Pick<Wheels, "long" | "wide"> & { draw?: string }): readonly Round[] => {
  if (draw !== "motor")
    return [
      [0, SLIM],
      [Math.max(0, long - SLIM), SLIM],
    ];
  const ends = Math.max(0, long - wide),
    n = Math.max(1, Math.ceil((2 * ends) / wide));
  return Array.from({ length: n + 1 }, (_, k) => [ends - (2 * ends * k) / n, wide] as const);
};
