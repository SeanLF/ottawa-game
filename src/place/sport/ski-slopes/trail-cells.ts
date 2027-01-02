import limits from "../../../base/idle-work/limits.json" with { type: "json" };
import { cellsWithin } from "../../../interface/browser-page/loading-curtain.ts";

export type Cells = readonly string[];
export interface TrailCells {
  pistes: Cells;
  rolls: Cells;
}
const { trailCell: side } = limits;

export const trailCells = (trails: readonly { at: [number, number][] }[]): Cells =>
  [
    ...new Set(trails.flatMap(({ at }) => at.map(([x, y]) => `${Math.floor(x / side)},${Math.floor(y / side)}`))),
  ].sort();

export const trailsNear = (cells: ReadonlySet<string>, x: number, y: number, metres: number): boolean =>
  cellsWithin(x, y, metres, side).some(([i, j]) => cells.has(`${i},${j}`));
