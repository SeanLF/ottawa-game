import assert from "node:assert/strict";
import { test } from "node:test";
import { cellOf } from "../../../base/core/spatial-hash-cells.ts";
import { below, finder, opened, stretches, type Through, type Walls, within } from "./passage-openings.ts";

const room = [6, 0, 10, 0, 10, 10, 6, 10, 6, 0];
const way = (more: Partial<Through> = {}): Through => ({
  ways: [1],
  house: 77,
  kind: "house",
  whole: false,
  z: 64.5,
  floor: 60,
  room: [room],
  open: [room],
  roof: { v: [], t: [] },
  walls: [],
  posts: [],
  lamps: [],
  ...more,
});
const front = [0, 0, 20, 0, 0, 12, 60, 0],
  side = [20, 0, 20, 10, 0, 12, 60, 0],
  tower = [0, 0, 20, 0, 12, 30, 60, 0],
  other = [0, 0, 20, 0, 0, 12, 60, 1];
const given = (...rows: number[][]) => ({
  walls: Float32Array.from(rows.flat()),
  feet: Float32Array.from(rows.flatMap((r) => (r[4] ? [-99, 0] : [0.1, 3]))),
  low: Float32Array.from(rows.map((r) => (r[4] ? r[4] : -0.2))),
});
const rowsOf = (w: Float32Array) =>
  Array.from({ length: w.length / 8 }, (_, k) =>
    [...w.subarray(k * 8, k * 8 + 8)].map((v) => Math.round(v * 100) / 100),
  );

test("the front stops above the way and stays beside it", () => {
  const out = opened(given(front, side), [77], [way()]);
  assert.deepEqual(rowsOf(out.walls), [
    [0, 0, 6, 0, 0, 12, 60, 0],
    [6, 0, 10, 0, 4.5, 12, 60, 0],
    [10, 0, 20, 0, 0, 12, 60, 0],
    side,
  ]);
  assert.deepEqual(
    [...out.feet].map((v) => Math.round(v * 10) / 10),
    [0.1, 3, -99, 0, 0.1, 3, 0.1, 3],
  );
  assert.equal(out.low?.length, 4);
});
test("walls high above the way and walls of other houses stay whole", () =>
  assert.deepEqual(rowsOf(opened(given(tower, other), [77, 78], [way()]).walls), [tower, other]));
test("a bridge between two houses has no wall down to the street on any side", () =>
  assert.deepEqual(
    rowsOf(opened(given(front, side), [77], [way({ whole: true })]).walls).map((r) => r[4]),
    [4.5, 4.5],
  ));
test("a block without such a house keeps its lists", () => {
  const g = given(front);
  assert.equal(opened(g, [78], [way()]), g);
});
test("a wall that the way leaves twice opens twice", () =>
  assert.deepEqual(
    stretches([[2, 0, 4, 0, 4, 10, 2, 10, 2, 0], room], 0, 0, 20, 0).map((r) => r.map((v) => Math.round(v * 20))),
    [
      [2, 4],
      [6, 10],
    ],
  ));
test("a spot is found in its own shape only, and not in a hole", () => {
  const a = way(),
    at = finder([a, way({ room: [[30, 0, 40, 0, 40, 10, 30, 10, 30, 0]] })], (t) => t.room);
  assert.equal(at(8, 5), a);
  assert.equal(at(20, 5), null);
  assert.equal(
    within(
      [
        [0, 0, 10, 0, 10, 10, 0, 10, 0, 0],
        [4, 4, 4, 6, 6, 6, 6, 4, 4, 4],
      ],
      5,
      5,
    ),
    false,
  );
});
test("whoever is under an open house has no roof before him, and whoever is on it or flies beside its floors has", () => {
  const free = (up: number) => below(74.1, 69.9, up);
  assert.deepEqual([0, 1.7, 4, 5, 9.6].map(free), [true, true, true, false, false]);
  assert.equal(below(null, 69.9, 0), false);
});

const INSIDE = 0.15,
  LEAST = 0.06,
  CELL = 8,
  AIR = -99;

const oldCrossings = (rings: number[][], ax: number, ay: number, dx: number, dy: number): number[] =>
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
const oldWithin = (rings: number[][], x: number, y: number): boolean => {
  let odd = false;
  for (const r of rings)
    for (let k = 0; k < r.length - 2; k += 2)
      if (r[k + 1] > y !== r[k + 3] > y && x < r[k] + ((y - r[k + 1]) * (r[k + 2] - r[k])) / (r[k + 3] - r[k + 1]))
        odd = !odd;
  return odd;
};
const oldStretches = (rings: number[][], ax: number, ay: number, bx: number, by: number): [number, number][] => {
  const dx = bx - ax,
    dy = by - ay,
    long = Math.hypot(dx, dy) || 1,
    x = ax - (dy / long) * INSIDE,
    y = ay + (dx / long) * INSIDE,
    at = [0, ...oldCrossings(rings, x, y, dx, dy).sort((a, b) => a - b), 1],
    out: [number, number][] = [];
  for (let k = 1; k < at.length; k += 1) {
    const [a, b] = [at[k - 1], at[k]],
      last = out[out.length - 1];
    if ((b - a) * long < LEAST || !oldWithin(rings, x + (dx * (a + b)) / 2, y + (dy * (a + b)) / 2)) continue;
    if (last && (a - last[1]) * long < LEAST) last[1] = b;
    else out.push([a, b]);
  }
  return out;
};
const oldOpened = (given: Walls, own: readonly number[], list: readonly Through[]): Walls => {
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
              : oldStretches(t.room, ax, ay, bx, by).map(([p, q]) => [p, q, t.z] as const),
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
const oldFinder = <T>(list: readonly T[], shape: (one: T) => number[][]) => {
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
    for (const one of cells.get(cellOf(cell(x), cell(y))) ?? []) if (oldWithin(shape(one), x, y)) return one;
    return null;
  };
};

let seed = 987654321;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const ringOf = (lo: number, hi: number, n: number): number[] => {
  const out: number[] = [],
    cx = lo + rnd() * (hi - lo),
    cy = lo + rnd() * (hi - lo),
    r = (0.3 + rnd()) * Math.min(hi - lo, 6) * 0.5;
  for (let k = 0; k < n; k += 1) {
    const a = (k / n) * Math.PI * 2,
      q = r * (0.4 + rnd() * 0.6);
    out.push(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
  }
  out.push(out[0], out[1]);
  return out;
};
const ringsOf = (lo: number, hi: number): number[][] => {
  const n = 1 + Math.floor(rnd() * 3),
    out: number[][] = [];
  for (let k = 0; k < n; k += 1) out.push(ringOf(lo, hi, 3 + Math.floor(rnd() * 5)));
  return out;
};
test("old and new answers agree bit for bit on random inputs", () => {
  for (let n = 0; n < 2000; n += 1) {
    const rings = ringsOf(0, 20),
      ax = rnd() * 24 - 2,
      ay = rnd() * 24 - 2,
      bx = rnd() * 24 - 2,
      by = rnd() * 24 - 2;
    assert.deepStrictEqual(stretches(rings, ax, ay, bx, by), oldStretches(rings, ax, ay, bx, by));
    assert.equal(within(rings, ax, ay), oldWithin(rings, ax, ay));
  }
  for (let n = 0; n < 2000; n += 1) {
    const rows: number[][] = [],
      count = 1 + Math.floor(rnd() * 5),
      own: number[] = [11, 12, 13];
    for (let k = 0; k < count; k += 1)
      rows.push([rnd() * 20, rnd() * 20, rnd() * 20, rnd() * 20, 0, 12, 60, Math.floor(rnd() * 4)]);
    const given = {
        walls: Float32Array.from(rows.flat()),
        feet: Float32Array.from(rows.flatMap(() => [rnd() * 5, rnd() * 8])),
        low: rnd() < 0.5 ? Float32Array.from(rows.map(() => rnd() - 0.5)) : null,
      },
      list: Through[] = [];
    for (let k = 0; k < 1 + Math.floor(rnd() * 3); k += 1)
      list.push({
        ...way(),
        house: own[Math.floor(rnd() * 4)],
        whole: rnd() < 0.25,
        z: 60 + rnd() * 12,
        room: ringsOf(0, 20),
      });
    assert.deepStrictEqual(opened(given, own, list), oldOpened(given, own, list));
  }
  for (let n = 0; n < 2000; n += 1) {
    const list = Array.from({ length: 1 + Math.floor(rnd() * 4) }, () => ({ id: rnd(), shape: ringsOf(0, 60) }));
    const now = finder(list, (one) => one.shape),
      was = oldFinder(list, (one) => one.shape);
    for (let q = 0; q < 4; q += 1) {
      const x = rnd() * 60,
        y = rnd() * 60;
      assert.deepStrictEqual(now(x, y), was(x, y));
    }
  }
});
