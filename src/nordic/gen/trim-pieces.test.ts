import assert from "node:assert/strict";
import test from "node:test";
import { DOWNPIPE_LIMIT, downpipe } from "./trim-pieces.ts";

test("a 12 m downpipe stays under the triangle limit", () => {
  const piece = downpipe(12);
  assert.ok(piece.triangles < DOWNPIPE_LIMIT, `${piece.triangles}`);
});

test("a downpipe reaches from the gutter to the ground", () => {
  const piece = downpipe(12);
  let low = Infinity;
  let high = -Infinity;
  for (const part of piece.parts.values())
    for (let k = 1; k < part.at.length; k += 3) {
      low = Math.min(low, part.at[k]);
      high = Math.max(high, part.at[k]);
    }
  assert.ok(low <= 0.02, `foot ${low}`);
  assert.ok(high >= 12 - 1e-6, `top ${high}`);
});
