import { ShapeUtils, Vector2 } from "three";
import type { Point } from "../beach/shore.ts";
import { pieces } from "../city/cut.ts";

export const SIZE = 128;
const GRID = SIZE / 24;
type Tri = Point[];
/** The outlines as triangles, sorted by the block of 128 m they lie in. */
export const byBlock = (rings: readonly Point[][]): Map<string, Tri[]> => {
  const out = new Map<string, Tri[]>();
  for (const ring of rings)
    for (const tri of ShapeUtils.triangulateShape(
      ring.map(([x, y]) => new Vector2(x, y)),
      [],
    ))
      for (const { tris } of pieces(
        tri.map((k) => ring[k]),
        0,
        0,
        SIZE,
      ))
        for (const t of tris) {
          const at = (axis: 0 | 1): number => Math.floor((t[0][axis] + t[1][axis] + t[2][axis]) / 3 / SIZE),
            key = `${at(0)},${at(1)}`,
            had = out.get(key);
          if (had) had.push(t);
          else out.set(key, [t]);
        }
  return out;
};
/** One block of still water as rows for `surface`: cut into squares fine enough to carry the edge of the swept lane. */
export const sheet = (
  tris: readonly Tri[],
  tell: (x: number, y: number) => readonly number[],
): { rows: Float32Array; index: Float32Array } => {
  const rows: number[] = [],
    index: number[] = [],
    known = new Map<string, number>();
  let many = 0;
  const spot = ([x, y]: Point): number => {
    const key = `${Math.round(x * 100)},${Math.round(y * 100)}`,
      had = known.get(key);
    if (had !== undefined) return had;
    rows.push(x, y, ...tell(x, y));
    known.set(key, many);
    return many++;
  };
  for (const tri of tris)
    for (const { tris: small } of pieces(tri, 0, 0, GRID))
      for (const t of small) {
        const [a, b, c] = t.map(spot),
          turn = (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[2][0] - t[0][0]) * (t[1][1] - t[0][1]);
        if (a === b || b === c || a === c) continue;
        index.push(...(turn > 0 ? [a, b, c] : [a, c, b]));
      }
  return { rows: new Float32Array(rows), index: new Float32Array(index) };
};
