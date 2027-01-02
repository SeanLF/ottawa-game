import assert from "node:assert/strict";
import { test } from "node:test";
import { bearing } from "./bearing.ts";

test("the real street is seen the way he looks: north is 0, east 90", () => {
  const here = [-75.6967, 45.42067] as const;
  assert.deepEqual(
    [
      [0, 0.001],
      [0.001, 0],
      [0, -0.001],
      [-0.001, 0],
    ].map(([e, n]) => bearing(here, [here[0] + e, here[1] + n])),
    [0, 90, 180, 270],
  );
});
