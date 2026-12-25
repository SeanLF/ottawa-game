import { BOTH, face, type Heap, type Node, type Spot } from "../water/sweep";
import type { Sheet } from "./dig";

/** Adds a sheet of triangles to a mesh. */
export const lay = (h: Heap, { v, t }: Sheet, kind: number, show = BOTH) => {
  for (let k = 0; k < t.length; k += 3) { const p = [0, 1, 2].map((c): Spot => [v[t[k + c] * 3], v[t[k + c] * 3 + 1], v[t[k + c] * 3 + 2]]); face(h, p, p.map(([x, y]) => [x, y]), kind, p[0][2] - 9, show); }
};
/** Reads a run of wall points: place, the way outwards, foot and top. */
export const nodesOf = (n: number[]): Node[] => {
  let s = 0;
  return Array.from({ length: n.length / 6 }, (_, k) => { const [x, y, ox, oy, level, top] = n.slice(k * 6, k * 6 + 6); if (k) s += Math.hypot(x - n[k * 6 - 6], y - n[k * 6 - 5]); return { x, y, ox, oy, level, top, s }; });
};
/** The same runs in the form the player's collisions use. */
export const barriers = (runs: number[][]): number[] => runs.flatMap((n) => Array.from({ length: n.length / 6 - 1 }, (_, k) => k * 6).flatMap((k) => { const low = Math.min(n[k + 4], n[k + 10]); return [n[k], n[k + 1], n[k + 6], n[k + 7], 0.01, Math.max(n[k + 5], n[k + 11]) - low, low, -1]; }));
