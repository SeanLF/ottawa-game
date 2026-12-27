export type Gift = "heart" | "rounds";
/** One of them that went down. `missing`: hearts he has lost; `takes`: what he holds can be filled; `dry`: how many went down since the last gift; `row`: hits in a row. The lots go from 0 to 1. */
export interface Downed {
  grown: boolean;
  big: boolean;
  missing: number;
  takes: boolean;
  dry: number;
  row: number;
  lot: number;
  which: number;
}
const DRY = 9,
  ROW = 10,
  WORST = 3;
/** What it leaves behind. Children and animals leave nothing, so nobody has a reason to aim at them. */
export const gives = ({ grown, big, missing, takes, dry, row, lot, which }: Downed, share: number): Gift | null => {
  if (!grown || (!big && dry < DRY && (row === 0 || row % ROW !== 0) && lot >= share)) return null;
  if (missing > 0 && (missing >= WORST || !takes || which < 0.5)) return "heart";
  return takes ? "rounds" : null;
};
/** Its share of its size so many seconds after it fell: it pops up, stays, and goes in the last second. */
export const sizeAt = (age: number, stays: number): number => Math.max(0, Math.min(1, age / 0.18, stays - age));
