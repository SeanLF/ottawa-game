export type Gift = "heart" | "rounds";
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
export const gives = ({ grown, big, missing, takes, dry, row, lot, which }: Downed, share: number): Gift | null => {
  if (!grown || (!big && dry < DRY && (row === 0 || row % ROW !== 0) && lot >= share)) return null;
  if (missing > 0 && (missing >= WORST || !takes || which < 0.5)) return "heart";
  return takes ? "rounds" : null;
};
export const sizeAt = (age: number, stays: number): number => Math.max(0, Math.min(1, age / 0.18, stays - age));
