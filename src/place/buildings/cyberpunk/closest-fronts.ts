import type { Piece } from "./tower-geometry.ts";

export interface Range {
  reach: number;
  most: number;
  keep: number;
  tallest: number;
}
const FRONTS = 3;
export const dressable = ({ front, h, w, d }: Piece, { tallest }: Pick<Range, "tallest">): boolean =>
  front < FRONTS && h >= tallest && Math.min(w, d) >= 12;
export const closest = (
  pieces: readonly Piece[],
  at: { x: number; y: number },
  range: Range,
  had: ReadonlySet<number>,
): number[] =>
  pieces
    .flatMap((p, k) => {
      const far = Math.hypot(p.x - at.x, p.y - at.y) - Math.hypot(p.w, p.d) / 2;
      return dressable(p, range) && far < range.reach * (had.has(k) ? range.keep : 1)
        ? [{ k, rank: had.has(k) ? far / range.keep : far }]
        : [];
    })
    .sort((a, b) => a.rank - b.rank)
    .slice(0, range.most)
    .map(({ k }) => k);
