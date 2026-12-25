import { cellOf } from "../cells.ts";
import type { Edges } from "../room.ts";
import type { Piece } from "./stack.ts";

/** What the towers are to somebody in the air. All heights are over the sea; `z` is where his feet are. */
export interface Solid {
  /** The top of what stands here and begins below his head, so a bridge high over him is no roof. -Infinity when there is nothing. */
  top: (x: number, y: number, z: number) => number;
  /** How high his feet can go before his head meets a bridge or an overhang. */
  under: (x: number, y: number, z: number) => number;
  /** The walls round here, as the houses keep theirs. */
  near: (x: number, y: number) => Edges;
  /** Whether he is well inside one of them. */
  holds: (x: number, y: number, z: number) => boolean;
}
/** The towers while they stand, for whoever moves in the air; none in the other versions. */
export const tall: { now: Solid | null } = { now: null };

const CELL = 16, AREA = 128, REACH = 40, HEAD = 2, GAP = 0.05, WAIST = 1, DEEP = 1, RING = [[1, -1, 0, 1], [1, 1, 0, -1], [1, 1, -1, 0], [-1, 1, 1, 0], [-1, 1, 0, -1], [-1, -1, 0, 1], [-1, -1, 1, 0], [1, -1, -1, 0]];
interface Shape { p: Piece; c: number; s: number; top: number; r: number }
const covers = ({ p, c, s }: Shape, x: number, y: number, deep: number): boolean => {
  const dx = x - p.x, dy = y - p.y, u = Math.abs(dx * c + dy * s), v = Math.abs(dy * c - dx * s);
  return u < p.w / 2 - deep && v < p.d / 2 - deep && u + v < (p.w + p.d) / 2 - p.cut - deep * Math.SQRT2;
};
/** The eight sides of a block, or four when its corners are not cut, with the inside on their left as at a house. */
const sidesOf = ({ p, c, s, top }: Shape): number[] => {
  const at = RING.map(([a, b, i, j]) => { const u = a * p.w / 2 + i * p.cut, v = b * p.d / 2 + j * p.cut; return [p.x + u * c - v * s, p.y + u * s + v * c]; });
  return at.flatMap((a, k) => { const b = at[(k + 1) % at.length]; return Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.1 ? [] : [a[0], a[1], b[0], b[1], p.z, top, 0, 0]; });
};
/** The drawn blocks of the towers as solid things, in the same terms as the houses: a roof for each spot, and walls with a foot and a top. */
export const solidOf = (pieces: readonly Piece[]): Solid => {
  const all = pieces.map((p): Shape => ({ p, c: Math.cos(p.turn), s: Math.sin(p.turn), top: p.z + p.h, r: Math.hypot(p.w, p.d) / 2 })), cells = new Map<number, Shape[]>(), areas = new Map<number, Edges>(), none: Shape[] = [], cell = (v: number) => Math.floor(v / CELL);
  for (const one of all) {
    const { p, c, s } = one, a = (Math.abs(c) * p.w + Math.abs(s) * p.d) / 2, b = (Math.abs(s) * p.w + Math.abs(c) * p.d) / 2;
    for (let i = cell(p.x - a); i <= cell(p.x + a); i += 1) for (let j = cell(p.y - b); j <= cell(p.y + b); j += 1) { const key = cellOf(i, j), had = cells.get(key); if (had) had.push(one); else cells.set(key, [one]); }
  }
  const here = (x: number, y: number): readonly Shape[] => cells.get(cellOf(cell(x), cell(y))) ?? none;
  const area = (i: number, j: number): Edges => {
    const x = (i + 0.5) * AREA, y = (j + 0.5) * AREA;
    return { edges: Float32Array.from(all.filter(({ p, r }) => Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) < AREA / 2 + REACH + r).flatMap(sidesOf)) };
  };
  return {
    top: (x, y, z) => { let best = -Infinity; for (const one of here(x, y)) if (one.p.z < z + HEAD && one.top > best && covers(one, x, y, 0)) best = one.top; return best; },
    under: (x, y, z) => { let least = Infinity; for (const one of here(x, y)) if (one.p.z > z + WAIST && one.p.z < least && covers(one, x, y, 0)) least = one.p.z; return least - HEAD - GAP; },
    near: (x, y) => { const i = Math.floor(x / AREA), j = Math.floor(y / AREA), key = cellOf(i, j); let had = areas.get(key); if (!had) { had = area(i, j); areas.set(key, had); } return had; },
    holds: (x, y, z) => { for (const one of here(x, y)) if (one.p.z < z + WAIST && one.top > z + WAIST && covers(one, x, y, DEEP)) return true; return false; },
  };
};
