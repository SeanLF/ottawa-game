import assert from "node:assert/strict";
import { test } from "node:test";
import { offSegment, type Solid, solidAt } from "./solid-volume.ts";

test("a raised solid blocks at its own level and a non-standing solid offers no footing", () => {
  const board: Solid = {
    footprint: { kind: "segment", from: [0, 0], to: [4, 0], radius: 0.1 },
    bottom: 11,
    top: 12,
    blocks: true,
    stand: false,
  };
  assert.equal(solidAt(board, { x: 2, y: 0.2, margin: 0 }), null);
  assert.deepEqual(solidAt(board, { x: 2, y: 0.2, margin: 0.2, feet: 8, head: 10 }), {
    bottom: 11,
    top: 12,
    blocks: false,
    standing: null,
  });
  assert.equal(solidAt(board, { x: 2, y: 0, feet: 12, head: 13 })?.blocks, true);
  assert.equal(solidAt(board, { x: 2, y: 0, feet: 12.01, head: 13 })?.blocks, false);
  assert.equal(solidAt(board, { x: 2, y: 0, feet: 10, head: 11 })?.blocks, true);
});

test("a sampled floor supplies footing only at points with a surface", () => {
  const deck: Solid = {
    footprint: { kind: "sample", at: (x, y) => (x >= 0 && y >= 0 ? { top: x + y, bottom: x + y - 1 } : null) },
    blocks: false,
    stand: true,
  };
  assert.deepEqual(solidAt(deck, { x: 2, y: 4 }), { top: 6, bottom: 5, blocks: false, standing: 6 });
  assert.equal(solidAt(deck, { x: -1, y: 4 }), null);
});

test("the distance to a segment matches the old copies bit for bit", () => {
  let seed = 11;
  const next = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 4294967296 - 0.5) * 400;
  };
  const old = (ax: number, ay: number, bx: number, by: number, x: number, y: number): number => {
    const dx = bx - ax,
      dy = by - ay,
      t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - ax - dx * t, y - ay - dy * t);
  };
  const edges = [0, -0, 0.5, 1, -1, 2, -2, 1e-12, -1e-12, 1e6, -1e6, Infinity, -Infinity, NaN];
  const cases = edges.flatMap((a) => edges.map((b) => [a, a, b, b, b, a] as const));
  for (let k = 0; k < 3000; k += 1) cases.push([next(), next(), next(), next(), next(), next()]);
  for (const [ax, ay, bx, by, x, y] of cases) {
    const got = offSegment([ax, ay, bx, by], x, y),
      want = old(ax, ay, bx, by, x, y);
    assert.ok(Object.is(got, want), `${ax},${ay} to ${bx},${by} at ${x},${y}: ${got} vs ${want}`);
  }
  assert.ok(Object.is(offSegment([9, 9, 1, 2, 3, 4], 5, 6, 2), old(1, 2, 3, 4, 5, 6)));
});
