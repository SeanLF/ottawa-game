import { cellOf } from "../core/cells.ts";
import type { Sheet } from "../under/dig.ts";

/** A house with a way through it, as the city server gives it: the clear room under the ceiling z, and the wider strip where nobody meets a wall. */
export interface Through {
  ways: number[];
  house: number;
  kind: "house" | "link" | "canopy";
  whole: boolean;
  z: number;
  floor: number;
  room: number[][];
  open: number[][];
  roof: Sheet;
  walls: number[][];
  posts: [x: number, y: number, foot: number, top: number][];
  lamps: [x: number, y: number][];
}
export interface Walls {
  walls: Float32Array;
  feet: Float32Array;
  low: Float32Array | null;
}
const INSIDE = 0.15,
  LEAST = 0.06,
  CELL = 8,
  AIR = -99;

const crossings = (rings: number[][], ax: number, ay: number, dx: number, dy: number): number[] =>
  rings.flatMap((r) => {
    const out: number[] = [];
    for (let k = 0; k < r.length - 2; k += 2) {
      const ex = r[k + 2] - r[k],
        ey = r[k + 3] - r[k + 1],
        across = dx * ey - dy * ex;
      if (Math.abs(across) < 1e-9) continue;
      const t = ((r[k] - ax) * ey - (r[k + 1] - ay) * ex) / across,
        u = ((r[k] - ax) * dy - (r[k + 1] - ay) * dx) / across;
      if (t > 0 && t < 1 && u >= 0 && u <= 1) out.push(t);
    }
    return out;
  });
/** Whether a spot lies in a shape of closed rings; a ring inside another is a hole. */
export const within = (rings: number[][], x: number, y: number): boolean => {
  let odd = false;
  for (const r of rings)
    for (let k = 0; k < r.length - 2; k += 2)
      if (r[k + 1] > y !== r[k + 3] > y && x < r[k] + ((y - r[k + 1]) * (r[k + 2] - r[k])) / (r[k + 3] - r[k + 1]))
        odd = !odd;
  return odd;
};
/** The stretches of a wall, from 0 to 1, that have the way through behind them. The house lies to the left of its walls. */
export const stretches = (rings: number[][], ax: number, ay: number, bx: number, by: number): [number, number][] => {
  const dx = bx - ax,
    dy = by - ay,
    long = Math.hypot(dx, dy) || 1,
    x = ax - (dy / long) * INSIDE,
    y = ay + (dx / long) * INSIDE,
    at = [0, ...crossings(rings, x, y, dx, dy).sort((a, b) => a - b), 1],
    out: [number, number][] = [];
  for (let k = 1; k < at.length; k += 1) {
    const [a, b] = [at[k - 1], at[k]],
      last = out[out.length - 1];
    if ((b - a) * long < LEAST || !within(rings, x + (dx * (a + b)) / 2, y + (dy * (a + b)) / 2)) continue;
    if (last && (a - last[1]) * long < LEAST) last[1] = b;
    else out.push([a, b]);
  }
  return out;
};
/** The walls of a block with the ways through it left open: a wall stops above the way, and stays as it was beside it. */
export const opened = (given: Walls, own: readonly number[], list: readonly Through[]): Walls => {
  const mine = new Map<number, Through[]>();
  for (const t of list) {
    const b = own.indexOf(t.house);
    if (b >= 0) mine.set(b, [...(mine.get(b) ?? []), t]);
  }
  if (!mine.size) return given;
  const walls: number[] = [],
    feet: number[] = [],
    low: number[] = [];
  for (let k = 0; k < given.walls.length; k += 8) {
    const [ax, ay, bx, by, from, to, base, b] = given.walls.subarray(k, k + 8),
      foot = given.feet.subarray(k / 4, k / 4 + 2),
      least = given.low?.[k / 8] ?? 0,
      cuts = (mine.get(b) ?? [])
        .flatMap((t) =>
          t.z - base <= from
            ? []
            : t.whole
              ? [[0, 1, t.z] as const]
              : stretches(t.room, ax, ay, bx, by).map(([p, q]) => [p, q, t.z] as const),
        )
        .sort((p, q) => p[0] - q[0]);
    const put = (p: number, q: number, z: number | null) => {
      if (q - p < 1e-4 || (z !== null && z - base >= to)) return;
      walls.push(
        ax + (bx - ax) * p,
        ay + (by - ay) * p,
        ax + (bx - ax) * q,
        ay + (by - ay) * q,
        z === null ? from : z - base,
        to,
        base,
        b,
      );
      feet.push(...(z === null ? foot : [AIR, 0]));
      low.push(z === null ? least : z - base);
    };
    let done = 0;
    for (const [p, q, z] of cuts) {
      if (q <= done) continue;
      put(done, Math.max(done, p), null);
      put(Math.max(done, p), q, z);
      done = q;
    }
    put(done, 1, null);
  }
  return { walls: Float32Array.from(walls), feet: Float32Array.from(feet), low: given.low && Float32Array.from(low) };
};
/** Whether something that far above the ground has the way under a house over it, and not the house itself: its roof is no roof for whoever is below. */
export const below = (lid: number | null, foot: number | null, up: number): boolean =>
  lid !== null && (foot === null || foot + up < lid);
/** Finds the first shape at a spot, without asking all of them. */
export const finder = <T>(list: readonly T[], shape: (one: T) => number[][]) => {
  const cells = new Map<number, T[]>(),
    cell = (v: number) => Math.floor(v / CELL);
  for (const one of list) {
    const all = shape(one).flat(),
      xs = all.filter((_, k) => k % 2 === 0),
      ys = all.filter((_, k) => k % 2 === 1);
    for (let a = cell(Math.min(...xs)); a <= cell(Math.max(...xs)); a += 1)
      for (let b = cell(Math.min(...ys)); b <= cell(Math.max(...ys)); b += 1) {
        const had = cells.get(cellOf(a, b));
        if (had) had.push(one);
        else cells.set(cellOf(a, b), [one]);
      }
  }
  return (x: number, y: number): T | null => {
    for (const one of cells.get(cellOf(cell(x), cell(y))) ?? []) if (within(shape(one), x, y)) return one;
    return null;
  };
};
