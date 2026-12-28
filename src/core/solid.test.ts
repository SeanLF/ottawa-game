import assert from "node:assert/strict";
import { test } from "node:test";
import { type Solid, solidAt } from "./solid.ts";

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
