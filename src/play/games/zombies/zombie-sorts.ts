import type { Sort } from "../game-table.ts";
import type { Act } from "./zombie-animations.ts";

export const walkOf = ({ acts }: Pick<Sort, "acts">, lot: number): Act => {
  const all = Object.entries(acts);
  let left = lot * all.reduce((a, [, n]) => a + n, 0);
  return (all.find(([, n]) => (left -= n) < 0) ?? all[0])[0] as Act;
};
export const paceOf = (kind: number, sort: number, lot: number): number => kind * sort * (0.85 + 0.3 * lot);
