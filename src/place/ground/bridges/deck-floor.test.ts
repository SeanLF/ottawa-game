import assert from "node:assert/strict";
import { test } from "node:test";
import { solidAt } from "../../../base/core/solid-volume.ts";
import { contains, deckSurface, holds, level, outline } from "./deck-floor.ts";

test("packed rings keep holes and edge ties without joining consecutive rings", () => {
  const rings = [
      [
        [0, 0],
        [4, 0],
        [4, 4],
        [0, 4],
        [0, 0],
      ],
      [
        [1, 1],
        [1, 3],
        [3, 3],
        [3, 1],
        [1, 1],
      ],
    ],
    shape = outline(rings),
    grid = { x: 0, y: 0, n: 2, z: [0.01, 1.23, 2.34, 3.45] },
    surface = deckSurface({ rings, grid });
  for (const x of [-0.01, 0, 0.1, 1, 2, 3, 4])
    for (const y of [0, 0.5, 1, 2, 3, 4]) {
      assert.equal(contains(shape, x, y), holds(rings, x, y));
      assert.equal(
        contains(shape, x, y) ? level({ ...grid, z: Float64Array.from(grid.z) }, x, y) : null,
        solidAt(surface, { x, y })?.standing ?? null,
      );
    }
});
