import { cellOf } from "../core/cells.ts";
import { facet, type Spot } from "../bridge/drape.ts";

/** One underpass of the map, as the city server gives it: floor, roof and walls, the portals, and its tunnels. */
export interface Sheet {
  v: number[];
  t: number[];
}
export interface Opening {
  gone: number[];
  left: number[];
}
export interface Passage {
  ids: number[];
  floor: Sheet;
  roof: Sheet;
  walls: [kind: number, nodes: number[]][];
  gates: number[][];
  ways: number[][];
}
/** All underpasses, and the openings of the ground by block, those under deep stairs too. */
export interface Dug {
  passages: Passage[];
  ground: Record<string, Opening>;
}
type Lookup = (x: number, y: number) => number | null;
const CELL = 4,
  SIDE = 1e-6,
  ALONG = 0.9,
  NEAR = 1.5;
/** Finds the height of a sheet of triangles at a spot, or null beside it. */
export const lookup = (sheets: Sheet[]): Lookup => {
  const cells = new Map<number, number[][]>();
  for (const { v, t } of sheets)
    for (let k = 0; k < t.length; k += 3) {
      const tri = [0, 1, 2].flatMap((c) => v.slice(t[k + c] * 3, t[k + c] * 3 + 3)),
        xs = [tri[0], tri[3], tri[6]],
        ys = [tri[1], tri[4], tri[7]];
      for (let a = Math.floor(Math.min(...xs) / CELL); a <= Math.floor(Math.max(...xs) / CELL); a += 1)
        for (let b = Math.floor(Math.min(...ys) / CELL); b <= Math.floor(Math.max(...ys) / CELL); b += 1)
          cells.set(cellOf(a, b), [...(cells.get(cellOf(a, b)) ?? []), tri]);
    }
  return (x, y) => {
    const near = cells.get(cellOf(Math.floor(x / CELL), Math.floor(y / CELL)));
    if (near)
      for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of near) {
        const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax),
          p = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area,
          q = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area,
          r = 1 - p - q;
        if (p >= -SIDE && q >= -SIDE && r >= -SIDE) return p * az + q * bz + r * cz;
      }
    return null;
  };
};
/** Tells whether a piece of a path is the path of a tunnel and not one that crosses above it. */
export const follows = (ways: number[][], a: Spot, b: Spot): boolean => {
  const x = (a[0] + b[0]) / 2,
    y = (a[1] + b[1]) / 2,
    l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return ways.some((w) => {
    for (let k = 3; k < w.length; k += 3) {
      const ex = w[k] - w[k - 3],
        ey = w[k + 1] - w[k - 2],
        long = Math.hypot(ex, ey) || 1,
        t = Math.max(0, Math.min(1, ((x - w[k - 3]) * ex + (y - w[k - 2]) * ey) / (long * long)));
      if (
        Math.hypot(x - w[k - 3] - ex * t, y - w[k - 2] - ey * t) < NEAR &&
        Math.abs(((b[0] - a[0]) * ex + (b[1] - a[1]) * ey) / (l * long)) > ALONG
      )
        return true;
    }
    return false;
  });
};
/** The ground mesh of a block with its opening: the triangles that stay, then the rest of those that were cut. */
export const cut = (index: ArrayLike<number>, vertices: number, { gone, left }: Opening): number[] => {
  const out: number[] = [],
    lost = new Set(gone);
  for (let k = 0; k < index.length; k += 3) if (!lost.has(k / 3)) out.push(index[k], index[k + 1], index[k + 2]);
  for (let k = 0; k < left.length / 2; k += 1) out.push(vertices + k);
  return out;
};
/** Gives the pieces of cut triangles the light direction of the ground they were cut from; without it they are black. */
export const upright = (
  normal: { getComponent(k: number, c: number): number; setXYZ(k: number, x: number, y: number, z: number): unknown },
  n: number,
  left: number[],
): void => {
  const [x, y, z] = [0, 1, 2].map((c) => Float32Array.from({ length: n * n }, (_, k) => normal.getComponent(k, c)));
  for (let k = 0; k < left.length; k += 2) {
    const a = left[k],
      b = left[k + 1];
    normal.setXYZ(n * n + k / 2, facet(x, n, a, b), facet(y, n, a, b), facet(z, n, a, b));
  }
};
const PIECE = 0.2,
  OVER = 0.3,
  HOLD = 1;
/** The walls of an open ramp leave a gap where a stair comes down through them: the city only knew the ramp. A stair that passes above the wall does not open it. The door of a hall opens the wall of a passage in the same way. */
export const parted = (
  runs: [kind: number, nodes: number[]][],
  step: (x: number, y: number) => number | null,
  of = HOLD,
): [kind: number, nodes: number[]][] =>
  runs.flatMap(([kind, n]): [number, number[]][] => {
    if (kind !== of) return [[kind, n]];
    const out: number[][] = [[]];
    let cut = false;
    for (let k = 0; k + 6 < n.length; k += 6) {
      const parts = Math.max(1, Math.ceil(Math.hypot(n[k + 6] - n[k], n[k + 7] - n[k + 1]) / PIECE)),
        at = (t: number) => [0, 1, 2, 3, 4, 5].map((c) => n[k + c] + (n[k + 6 + c] - n[k + c]) * t);
      const open = Array.from({ length: parts }, (_, p) => {
        const [x, y, , , level, top] = at((p + 0.5) / parts),
          z = step(x, y);
        return z !== null && z > level - OVER && z < top + OVER;
      });
      open.forEach((gone, p) => {
        const run = out[out.length - 1];
        if (gone) {
          cut = true;
          if (run.length) out.push([]);
          return;
        }
        if (!run.length) run.push(...at(p / parts));
        if (p === parts - 1 || open[p + 1]) run.push(...at((p + 1) / parts));
      });
    }
    return cut ? out.filter((run) => run.length).map((run) => [kind, run]) : [[kind, n]];
  });
