import { MARGIN, type Piece, UNIT } from "./pieces.ts";

const PLOT = 64,
  EDGE = MARGIN / PLOT,
  ROW = 512,
  SPOT = 4,
  LINE = 6,
  WALK = 1,
  WATER = 3,
  WIDTH = 40,
  TREE = 4,
  /** So far from the middle of a trunk one can stand. */ TRUNK = 0.9;
interface Plot {
  faces: number[];
  lines: number[];
  trees: number[];
}
type Plots = Map<number, Plot>;
const key = (i: number, j: number): number => (j + EDGE) * ROW + i + EDGE;
/** Sorts the painted faces and lines of a piece once into plots of 64 m. A line that is water is a brook, too shallow to matter. */
const sorted = ({ hard, lines, trees }: Piece): Plots => {
  const out: Plots = new Map(),
    put = (kind: keyof Plot, k: number, xs: number[], ys: number[], room: number): void => {
      for (
        let j = Math.floor((Math.min(...ys) - room) / PLOT);
        j <= Math.floor((Math.max(...ys) + room) / PLOT);
        j += 1
      )
        for (
          let i = Math.floor((Math.min(...xs) - room) / PLOT);
          i <= Math.floor((Math.max(...xs) + room) / PLOT);
          i += 1
        ) {
          const name = key(i, j),
            had = out.get(name) ?? { faces: [], lines: [], trees: [] };
          had[kind].push(k);
          out.set(name, had);
        }
    };
  for (let k = 0; k + SPOT * 3 <= hard.length; k += SPOT * 3)
    put(
      "faces",
      k,
      [0, 1, 2].map((n) => hard[k + n * SPOT] / UNIT - MARGIN),
      [0, 1, 2].map((n) => hard[k + n * SPOT + 1] / UNIT - MARGIN),
      0,
    );
  for (let k = 0; k + LINE <= lines.length; k += LINE)
    if (lines[k + 5] !== WATER)
      put(
        "lines",
        k,
        [lines[k] / UNIT - MARGIN, lines[k + 2] / UNIT - MARGIN],
        [lines[k + 1] / UNIT - MARGIN, lines[k + 3] / UNIT - MARGIN],
        lines[k + 4] / WIDTH,
      );
  for (let k = 0; k + TREE <= trees.length; k += TREE)
    put("trees", k, [trees[k] / UNIT - MARGIN], [trees[k + 1] / UNIT - MARGIN], TRUNK);
  return out;
};
const within = (t: Uint16Array, k: number, u: number, v: number): boolean => {
  const side = (a: number, b: number): number => {
      const p = k + a * SPOT,
        q = k + b * SPOT;
      return (t[q] - t[p]) * (v - t[p + 1]) - (t[q + 1] - t[p + 1]) * (u - t[p]);
    },
    [a, b, c] = [side(0, 1), side(1, 2), side(2, 0)];
  return (a >= 0 && b >= 0 && c >= 0) || (a <= 0 && b <= 0 && c <= 0);
};
const across = (t: Uint16Array, k: number, u: number, v: number): number => {
  const x = t[k + 2] - t[k],
    y = t[k + 3] - t[k + 1],
    part = Math.max(0, Math.min(1, ((u - t[k]) * x + (v - t[k + 1]) * y) / (x * x + y * y || 1)));
  return Math.hypot(u - t[k] - x * part, v - t[k + 1] - y * part);
};
/** What the pieces show at a point: the painted faces there, the lines over it and the trunks beside it. Null where no piece is. */
export const surface = (at: (x: number, y: number) => Piece | undefined) => {
  const plots = new WeakMap<Piece, Plots>();
  return (x: number, y: number): { faces: number[]; lines: number[]; trunk: boolean } | null => {
    const p = at(x, y);
    if (!p) return null;
    const u = x - p.x,
      v = y - p.y,
      had = plots.get(p) ?? sorted(p),
      here = had.get(key(Math.floor((u - MARGIN) / PLOT), Math.floor((v - MARGIN) / PLOT)));
    plots.set(p, had);
    if (!here) return { faces: [], lines: [], trunk: false };
    return {
      faces: here.faces.filter((k) => within(p.hard, k, u * UNIT, v * UNIT)).map((k) => p.hard[k + 2]),
      lines: here.lines
        .filter((k) => across(p.lines, k, u * UNIT, v * UNIT) < (p.lines[k + 4] / WIDTH) * UNIT)
        .map((k) => p.lines[k + 5]),
      trunk: here.trees.some((k) => Math.hypot(p.trees[k] / UNIT - u, p.trees[k + 1] / UNIT - v) < TRUNK),
    };
  };
};
type Looks = ReturnType<typeof surface>;
/** Whether the far city shows water at a point: inside a painted water, and under no road or path that crosses it. */
export const watered =
  (look: Looks) =>
  (x: number, y: number): boolean => {
    const here = look(x, y);
    return !!here && here.faces.length > 0 && here.faces.every((kind) => kind === WATER) && !here.lines.length;
  };
/** Whether it is grass or the floor of a wood: nothing painted, no road, at most a path, and no trunk in the way. */
export const wild =
  (look: Looks) =>
  (x: number, y: number): boolean => {
    const here = look(x, y);
    return !!here && !here.faces.length && !here.trunk && here.lines.every((kind) => kind === WALK);
  };
