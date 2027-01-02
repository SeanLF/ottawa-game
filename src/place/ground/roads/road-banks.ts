import { MathUtils } from "three";
export interface Near {
  path: number;
  beside: number;
  stop: number;
  hydrant: number;
  wall: number;
  end: number;
}
export type Open = Record<keyof Near, number[]>;
const openness = (open: Open, near: Near): number => {
  let least = 1;
  for (const k of Object.keys(open) as (keyof Near)[])
    least = Math.min(least, MathUtils.smoothstep(near[k], open[k][0], open[k][1]));
  return least;
};
export const bankAt = (
  { high: [low, high], open }: { high: number[]; open: Open },
  near: Near,
  lump: number,
): number => {
  const o = openness(open, near);
  return o < 0.12 ? 0 : (low + (high - low) * Math.max(0, Math.min(1, lump))) * o;
};
export const steady = (row: number[], jump = 0.9): number[] =>
  row.map((v, k) => {
    const near = row
      .slice(Math.max(0, k - 3), k + 4)
      .filter((q) => !Number.isNaN(q))
      .sort((a, b) => a - b);
    if (Number.isNaN(v) || near.length < 4) return NaN;
    const mid = near[near.length >> 1];
    return Math.abs(v - mid) > jump ? NaN : (v + mid) / 2;
  });
