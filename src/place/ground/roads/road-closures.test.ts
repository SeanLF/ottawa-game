import assert from "node:assert/strict";
import { test } from "node:test";
import { shutBy } from "./road-closures.ts";

test("a road for cars alone is shut on its asphalt and its shoulder, at its own height, and nowhere else", () => {
  const shut = shutBy([[6, 0, 0, 70, 200, 0, 74]]);
  assert.deepEqual(
    [
      [100, 5.9, 72],
      [100, -5.9, 72],
      [100, 6.1, 72],
      [100, 0, 66.5],
      [100, 0, 78],
      [205.9, 0, 74],
      [206.1, 0, 74],
    ].map(([x, y, z]) => shut(x, y, z)),
    [true, true, false, false, false, true, false],
  );
});
