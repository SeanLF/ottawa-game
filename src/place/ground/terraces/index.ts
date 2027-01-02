import { nearestOn, rows, type Terrace, terraced } from "./terrace-heights.ts";

const CELL = 2,
  EDGE = CELL * 1.5;
interface Known {
  box: [x0: number, y0: number, x1: number, y1: number];
  walked: ReturnType<typeof terraced>["walked"];
  near: () => Uint8Array;
  wide: number;
}
const known = rows.map((row: Terrace): Known => {
  const xs = row.polygon.map(([x]) => x),
    ys = row.polygon.map(([, y]) => y),
    box: Known["box"] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    wide = Math.ceil((box[2] - box[0]) / CELL),
    reach = Math.max(row.walk, row.stairs.wide / 2) + EDGE;
  let cells: Uint8Array | undefined;
  return {
    box,
    wide,
    walked: terraced(row).walked,
    near: () =>
      (cells ??= Uint8Array.from({ length: wide * Math.ceil((box[3] - box[1]) / CELL) }, (_, k) => {
        const x = box[0] + ((k % wide) + 0.5) * CELL,
          y = box[1] + (Math.floor(k / wide) + 0.5) * CELL;
        return Number([row.line, row.stairs.at].some((line) => nearestOn(line, x, y, 2).far < reach));
      })),
  };
});
export const terraceAt = (x: number, y: number): number | null => {
  for (const { box, walked, near, wide } of known) {
    if (x < box[0] || y < box[1] || x >= box[2] || y >= box[3]) continue;
    if (near()[Math.floor((y - box[1]) / CELL) * wide + Math.floor((x - box[0]) / CELL)]) return walked(x, y);
  }
  return null;
};
