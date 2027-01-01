import assert from "node:assert/strict";
import { test } from "node:test";
import { type Lamp, near } from "./lamps.ts";

test("lamps at two ends of the city are two groups, so that the camera can leave one out, and none is lost", () => {
  const lamps: Lamp[] = [
      [10, 10, 3],
      [20, 12, 3],
      [4000, -900, 3],
    ],
    groups = near(lamps, 256);
  assert.deepEqual(
    groups.map((g) => g.length),
    [2, 1],
  );
  assert.deepEqual(groups.flat(), lamps);
});
