import assert from "node:assert/strict";
import { test } from "node:test";
import { trailCells, trailsNear } from "./trail-cells.ts";

test("the public trail index keeps negative coordinates and finds a neighbouring cell", () => {
  const cells = new Set(
    trailCells([
      {
        at: [
          [-25, 25],
          [-20, 35],
          [60, 100],
        ],
      },
    ]),
  );
  assert.equal(cells.size, 2);
  assert.equal(trailsNear(cells, 12, 25, 20), true);
  assert.equal(trailsNear(cells, -8000, 0, 300), false);
});
