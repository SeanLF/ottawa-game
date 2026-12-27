import bank from "./bank.json" with { type: "json" };

type Height = (x: number, y: number) => number | null;
interface Side {
  /** Metres from the line, above 0 on its left. */ off: number /** The nearest place on it, and the way to the left. */;
  px: number;
  py: number;
  nx: number;
  ny: number;
}
const CELL = 128,
  { line, wide: WIDE, shore } = bank,
  cells = new Map<string, number[]>();
for (let k = 1; k < line.length; k += 1) {
  const [[ax, ay], [bx, by]] = [line[k - 1], line[k]];
  for (let i = Math.floor((Math.min(ax, bx) - WIDE) / CELL); i <= Math.floor((Math.max(ax, bx) + WIDE) / CELL); i += 1)
    for (
      let j = Math.floor((Math.min(ay, by) - WIDE) / CELL);
      j <= Math.floor((Math.max(ay, by) + WIDE) / CELL);
      j += 1
    )
      cells.set(`${i},${j}`, [...(cells.get(`${i},${j}`) ?? []), k]);
}
const beside = (x: number, y: number): Side | null => {
  let best: Side | null = null;
  for (const k of cells.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`) ?? []) {
    const [ax, ay] = line[k - 1],
      ex = line[k][0] - ax,
      ey = line[k][1] - ay,
      l = Math.hypot(ex, ey),
      t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (l * l))),
      px = ax + ex * t,
      py = ay + ey * t,
      off = Math.hypot(x - px, y - py) * (ex * (y - ay) - ey * (x - ax) < 0 ? -1 : 1);
    if (Math.abs(off) < (best ? Math.abs(best.off) : WIDE)) best = { off, px, py, nx: -ey / l, ny: ex / l };
  }
  return best;
};
/** Does the bank reach into this block? */
export const banked = (i: number, j: number): boolean => cells.has(`${i},${j}`);
/** The ground without the bank of the highway: as high as its two sides, and even between them. */
export const levelled =
  (height: Height): Height =>
  (x, y) => {
    const z = height(x, y),
      side = z === null ? null : beside(x, y);
    if (z === null || !side) return z;
    const left = height(side.px + side.nx * WIDE, side.py + side.ny * WIDE),
      right = height(side.px - side.nx * WIDE, side.py - side.ny * WIDE);
    if (left === null || right === null) return z;
    const t = (side.off + WIDE) / (2 * WIDE),
      flat = right + (left - right) * t * t * (3 - 2 * t),
      away = Math.hypot(x - shore.at[0], y - shore.at[1]),
      dry = Math.max(0, Math.min(1, (away - shore.reach + 40) / 40)),
      low = Math.max(flat, shore.least);
    return (z > low ? low : z) * (1 - dry) + flat * dry;
  };
