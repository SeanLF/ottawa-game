import { cellOf } from "../core/cells.ts";
import type { Sheet } from "../under/dig.ts";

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

const crossings = (rings: number[][], ax: number, ay: number, dx: number, dy: number): number[] => {
  const out: number[] = [];
  for (let r = 0; r < rings.length; r += 1) {
    const ring = rings[r];
    for (let k = 0; k < ring.length - 2; k += 2) {
      const ex = ring[k + 2] - ring[k],
        ey = ring[k + 3] - ring[k + 1],
        across = dx * ey - dy * ex;
      if (Math.abs(across) < 1e-9) continue;
      const t = ((ring[k] - ax) * ey - (ring[k + 1] - ay) * ex) / across,
        u = ((ring[k] - ax) * dy - (ring[k + 1] - ay) * dx) / across;
      if (t > 0 && t < 1 && u >= 0 && u <= 1) out.push(t);
    }
  }
  return out;
};
export const within = (rings: number[][], x: number, y: number): boolean => {
  let odd = false;
  for (let r = 0; r < rings.length; r += 1) {
    const ring = rings[r];
    for (let k = 0; k < ring.length - 2; k += 2) {
      const y1 = ring[k + 1],
        y2 = ring[k + 3];
      if (y1 > y !== y2 > y && x < ring[k] + ((y - y1) * (ring[k + 2] - ring[k])) / (y2 - y1)) odd = !odd;
    }
  }
  return odd;
};
export const stretches = (rings: number[][], ax: number, ay: number, bx: number, by: number): [number, number][] => {
  const dx = bx - ax,
    dy = by - ay,
    long = Math.hypot(dx, dy) || 1,
    x = ax - (dy / long) * INSIDE,
    y = ay + (dx / long) * INSIDE,
    cross = crossings(rings, x, y, dx, dy),
    out: [number, number][] = [];
  cross.sort((a, b) => a - b);
  const count = cross.length + 2;
  for (let k = 1; k < count; k += 1) {
    const a = k === 1 ? 0 : cross[k - 2],
      b = k === count - 1 ? 1 : cross[k - 1],
      last = out[out.length - 1];
    if ((b - a) * long < LEAST || !within(rings, x + (dx * (a + b)) / 2, y + (dy * (a + b)) / 2)) continue;
    if (last && (a - last[1]) * long < LEAST) last[1] = b;
    else out.push([a, b]);
  }
  return out;
};
const roomBox = (rings: number[][]): number[] => {
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (let r = 0; r < rings.length; r += 1) {
    const ring = rings[r];
    for (let k = 0; k < ring.length; k += 2) {
      const x = ring[k],
        y = ring[k + 1];
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return [x0, y0, x1, y1];
};
const throughsBy = (own: readonly number[], list: readonly Through[]): Map<number, Through[]> => {
  const mine = new Map<number, Through[]>();
  for (let k = 0; k < list.length; k += 1) {
    const t = list[k],
      b = own.indexOf(t.house);
    if (b < 0) continue;
    const had = mine.get(b);
    if (had) had.push(t);
    else mine.set(b, [t]);
  }
  return mine;
};
const boxesOf = (mine: Map<number, Through[]>): Map<Through, number[]> => {
  const boxes = new Map<Through, number[]>();
  for (const group of mine.values())
    for (let k = 0; k < group.length; k += 1) if (!boxes.has(group[k])) boxes.set(group[k], roomBox(group[k].room));
  return boxes;
};
const cutsInto = (cuts: number[], group: Through[] | undefined, boxes: Map<Through, number[]>, row: number[]): void => {
  if (!group) return;
  const ax = row[0],
    ay = row[1],
    bx = row[2],
    by = row[3],
    from = row[4],
    base = row[6],
    minX = Math.min(ax, bx) - INSIDE,
    maxX = Math.max(ax, bx) + INSIDE,
    minY = Math.min(ay, by) - INSIDE,
    maxY = Math.max(ay, by) + INSIDE;
  for (let g = 0; g < group.length; g += 1) {
    const t = group[g];
    if (t.z - base <= from) continue;
    if (t.whole) {
      cuts.push(0, 1, t.z);
      continue;
    }
    const box = boxes.get(t)!;
    if (maxX < box[0] || minX > box[2] || maxY < box[1] || minY > box[3]) continue;
    const found = stretches(t.room, ax, ay, bx, by);
    for (let s = 0; s < found.length; s += 1) cuts.push(found[s][0], found[s][1], t.z);
  }
};
const sortCuts = (cuts: number[]): void => {
  for (let j = 3; j < cuts.length; j += 3) {
    const p = cuts[j],
      q = cuts[j + 1],
      z = cuts[j + 2];
    let i = j - 3;
    while (i >= 0 && cuts[i] > p) {
      cuts[i + 3] = cuts[i];
      cuts[i + 4] = cuts[i + 1];
      cuts[i + 5] = cuts[i + 2];
      i -= 3;
    }
    cuts[i + 3] = p;
    cuts[i + 4] = q;
    cuts[i + 5] = z;
  }
};
interface Lists {
  walls: number[];
  feet: number[];
  low: number[];
}
const emit = (out: Lists, row: number[], p: number, q: number, z: number | null): void => {
  const ax = row[0],
    ay = row[1],
    bx = row[2],
    by = row[3],
    from = row[4],
    to = row[5],
    base = row[6],
    b = row[7];
  if (q - p < 1e-4 || (z !== null && z - base >= to)) return;
  out.walls.push(
    ax + (bx - ax) * p,
    ay + (by - ay) * p,
    ax + (bx - ax) * q,
    ay + (by - ay) * q,
    z === null ? from : z - base,
    to,
    base,
    b,
  );
  if (z === null) out.feet.push(row[8], row[9]);
  else out.feet.push(AIR, 0);
  out.low.push(z === null ? row[10] : z - base);
};
export const opened = (given: Walls, own: readonly number[], list: readonly Through[]): Walls => {
  const mine = throughsBy(own, list);
  if (!mine.size) return given;
  const boxes = boxesOf(mine),
    out: Lists = { walls: [], feet: [], low: [] },
    cuts: number[] = [],
    row: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let k = 0; k < given.walls.length; k += 8) {
    for (let c = 0; c < 8; c += 1) row[c] = given.walls[k + c];
    row[8] = given.feet[k / 4];
    row[9] = given.feet[k / 4 + 1];
    row[10] = given.low ? (given.low[k / 8] ?? 0) : 0;
    cuts.length = 0;
    cutsInto(cuts, mine.get(row[7]), boxes, row);
    sortCuts(cuts);
    let done = 0;
    for (let j = 0; j < cuts.length; j += 3) {
      const p = cuts[j],
        q = cuts[j + 1],
        z = cuts[j + 2];
      if (q <= done) continue;
      emit(out, row, done, Math.max(done, p), null);
      emit(out, row, Math.max(done, p), q, z);
      done = q;
    }
    emit(out, row, done, 1, null);
  }
  return {
    walls: Float32Array.from(out.walls),
    feet: Float32Array.from(out.feet),
    low: given.low && Float32Array.from(out.low),
  };
};
export const below = (lid: number | null, foot: number | null, up: number): boolean =>
  lid !== null && (foot === null || foot + up < lid);
const boundsOf = (rings: number[][]): number[] => {
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (let r = 0; r < rings.length; r += 1) {
    const ring = rings[r];
    for (let k = 0; k < ring.length; k += 2) {
      x0 = Math.min(x0, ring[k]);
      x1 = Math.max(x1, ring[k]);
      y0 = Math.min(y0, ring[k + 1]);
      y1 = Math.max(y1, ring[k + 1]);
    }
  }
  return [x0, y0, x1, y1];
};
export const finder = <T>(list: readonly T[], shape: (one: T) => number[][]) => {
  const cells = new Map<number, T[]>(),
    cell = (v: number) => Math.floor(v / CELL);
  for (let li = 0; li < list.length; li += 1) {
    const one = list[li],
      [x0, y0, x1, y1] = boundsOf(shape(one));
    for (let a = cell(x0); a <= cell(x1); a += 1)
      for (let b = cell(y0); b <= cell(y1); b += 1) {
        const key = cellOf(a, b),
          had = cells.get(key);
        if (had) had.push(one);
        else cells.set(key, [one]);
      }
  }
  return (x: number, y: number): T | null => {
    for (const one of cells.get(cellOf(cell(x), cell(y))) ?? []) if (within(shape(one), x, y)) return one;
    return null;
  };
};
