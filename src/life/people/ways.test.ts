import assert from "node:assert/strict";
import { test } from "node:test";
import { GRID, makeWays, middle, spot, wayBy, type Way } from "./ways.ts";

const way = (pts: number[], kind = 0): Way => {
  const far = new Float32Array(pts.length / 2);
  for (let k = 1; k < far.length; k += 1)
    far[k] = far[k - 1] + Math.hypot(pts[k * 2] - pts[k * 2 - 2], pts[k * 2 + 1] - pts[k * 2 - 1]);
  return { kind, ends: [0, 1], at: new Float32Array(pts), far, long: far[far.length - 1], crowd: 1 };
};
test("a point along a way is found between its corners and never leaves its ends", () => {
  const w = way([0, 0, 10, 0, 10, 10]);
  assert.deepEqual(spot(w, 0), [0, 0, 1, 0]);
  assert.deepEqual(spot(w, 5), [5, 0, 1, 0]);
  assert.deepEqual(spot(w, 10), [10, 0, 1, 0]);
  assert.deepEqual(spot(w, 15), [10, 5, 0, 1]);
  assert.deepEqual(spot(w, -3), [0, 0, 1, 0]);
  assert.deepEqual(spot(w, 99), [10, 10, 0, 1]);
});
test("the middle of a way is the corner in its middle", () => {
  assert.deepEqual(middle(way([0, 0, 4, 0, 4, 4, 0, 4])), [4, 4]);
  assert.deepEqual(middle(way([0, 0, 9, 0, 9, 9])), [9, 0]);
});
test("the way by a point is the nearest in its cell, and not a tram line", () => {
  const near = way([0, 0, 10, 0]),
    other = way([0, 5, 10, 5], 2),
    cell = `${Math.floor(5 / GRID)},${Math.floor(0.5 / GRID)}`,
    ways = [near, other],
    where = new Map([[cell, new Set([0, 1])]]);
  assert.deepEqual(wayBy(ways, where, 5, 0.5), [0, 5]);
  assert.equal(wayBy([other], new Map([[cell, new Set([0])]]), 5, 0.5), null);
  assert.equal(wayBy(ways, new Map(), 5, 0.5), null);
  assert.equal(wayBy(ways, new Map([["9,9", new Set([0])]]), 5, 0.5), null);
});
const oldWays = (raw: number[][], dense = 1): Way[] =>
  raw.map(([kind, a, b, busy, ...xy]) => {
    const n = xy.length / 2,
      far = new Float32Array(n);
    for (let k = 1; k < n; k += 1)
      far[k] = far[k - 1] + Math.hypot(xy[k * 2] - xy[k * 2 - 2], xy[k * 2 + 1] - xy[k * 2 - 1]);
    return {
      kind,
      ends: [a, b],
      at: new Float32Array(xy),
      far,
      long: far[n - 1],
      crowd: Math.min(7, 0.25 + busy * 0.16) * dense,
    };
  });
test("the ways of a net equal the old ones and share their buffers", () => {
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  for (let net = 0; net < 20; net += 1) {
    const raw = Array.from({ length: 1 + Math.floor(rand() * 30) }, (_, i) => {
      const n = 1 + Math.floor(rand() * 11),
        xy = Array.from({ length: n * 2 }, () => Math.round(rand() * 10000) / 10 - 500);
      return [Math.floor(rand() * 4), i, (i * 7 + 3) % 31, rand() * 5, ...xy];
    });
    const dense = 0.5 + rand();
    const actual = makeWays(raw, dense),
      expected = oldWays(raw, dense);
    assert.deepEqual(
      actual.map((w) => ({ ...w, at: [...w.at], far: [...w.far] })),
      expected.map((w) => ({ ...w, at: [...w.at], far: [...w.far] })),
    );
  }
  const ways = makeWays([
    [0, 0, 1, 1, 0, 0, 3, 4],
    [1, 1, 2, 2, 4, 4, 4, 8],
  ]);
  assert.equal(new Set(ways.map((w) => w.at.buffer)).size, 1);
  assert.equal(new Set(ways.map((w) => w.far.buffer)).size, 1);
  assert.notEqual(ways[0].at.buffer, ways[0].far.buffer);
});
