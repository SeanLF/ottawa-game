import { MARGIN, type Piece, UNIT } from "./pieces.ts";

const PLOT = 64, EDGE = MARGIN / PLOT, ROW = 512, SPOT = 4, LINE = 6, WATER = 3, WIDTH = 40;
interface Plot { faces: number[]; lines: number[] }
type Plots = Map<number, Plot>;
const key = (i: number, j: number): number => (j + EDGE) * ROW + i + EDGE;
/** Sorts the painted faces and lines of a piece once into plots of 64 m. A line that is water is a brook, too shallow to matter. */
const sorted = ({ hard, lines }: Piece): Plots => {
  const out: Plots = new Map(), put = (kind: keyof Plot, k: number, xs: number[], ys: number[], room: number): void => {
    for (let j = Math.floor((Math.min(...ys) - room) / PLOT); j <= Math.floor((Math.max(...ys) + room) / PLOT); j += 1) for (let i = Math.floor((Math.min(...xs) - room) / PLOT); i <= Math.floor((Math.max(...xs) + room) / PLOT); i += 1) {
      const name = key(i, j), had = out.get(name) ?? { faces: [], lines: [] };
      had[kind].push(k);
      out.set(name, had);
    }
  };
  for (let k = 0; k + SPOT * 3 <= hard.length; k += SPOT * 3) put("faces", k, [0, 1, 2].map((n) => hard[k + n * SPOT] / UNIT - MARGIN), [0, 1, 2].map((n) => hard[k + n * SPOT + 1] / UNIT - MARGIN), 0);
  for (let k = 0; k + LINE <= lines.length; k += LINE) if (lines[k + 5] !== WATER) put("lines", k, [lines[k] / UNIT - MARGIN, lines[k + 2] / UNIT - MARGIN], [lines[k + 1] / UNIT - MARGIN, lines[k + 3] / UNIT - MARGIN], lines[k + 4] / WIDTH);
  return out;
};
const within = (t: Uint16Array, k: number, u: number, v: number): boolean => {
  const side = (a: number, b: number): number => { const p = k + a * SPOT, q = k + b * SPOT; return (t[q] - t[p]) * (v - t[p + 1]) - (t[q + 1] - t[p + 1]) * (u - t[p]); }, [a, b, c] = [side(0, 1), side(1, 2), side(2, 0)];
  return (a >= 0 && b >= 0 && c >= 0) || (a <= 0 && b <= 0 && c <= 0);
};
const across = (t: Uint16Array, k: number, u: number, v: number): number => {
  const x = t[k + 2] - t[k], y = t[k + 3] - t[k + 1], part = Math.max(0, Math.min(1, ((u - t[k]) * x + (v - t[k + 1]) * y) / (x * x + y * y || 1)));
  return Math.hypot(u - t[k] - x * part, v - t[k + 1] - y * part);
};
/** Whether the far city shows water at a point: inside a painted water, and under no road or path that crosses it. */
export const watered = (at: (x: number, y: number) => Piece | undefined) => {
  const plots = new WeakMap<Piece, Plots>();
  return (x: number, y: number): boolean => {
    const p = at(x, y);
    if (!p) return false;
    const u = x - p.x, v = y - p.y, had = plots.get(p) ?? sorted(p), here = had.get(key(Math.floor((u - MARGIN) / PLOT), Math.floor((v - MARGIN) / PLOT)));
    plots.set(p, had);
    if (!here) return false;
    const hits = here.faces.filter((k) => within(p.hard, k, u * UNIT, v * UNIT));
    return hits.length > 0 && hits.every((k) => p.hard[k + 2] === WATER) && !here.lines.some((k) => across(p.lines, k, u * UNIT, v * UNIT) < p.lines[k + 4] / WIDTH * UNIT);
  };
};
