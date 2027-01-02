import assert from "node:assert/strict";
import { test } from "node:test";
import { type Fright, PEACE, plight } from "./shots.ts";

const lengths = { struck: 1.2, duck: 1 },
  one = {},
  other = {},
  near = { x: 5, y: 0 };
const fright: Fright = {
  hit: new Map([[one, 10]]),
  ducked: new Map([[other, 10]]),
  bang: { x: 0, y: 0, t: 10, far: 30 },
};
test("whoever is hit goes down, holds the spot and stays there", () => {
  assert.deepEqual(
    [10.5, 12, 500].map((t) => plight(one, near, 0.3, fright, t, lengths)?.act),
    ["struck", "holds", "holds"],
  );
});
test("somebody the shot passed ducks, then runs from it, and calms down in the end", () => {
  assert.deepEqual(
    [10.5, 11.9, 30].map((t) => plight(other, near, 0.3, fright, t, lengths)?.act ?? null),
    ["duck", "jog", null],
  );
});
test("far from the bang nobody runs, and without a shot nothing happens", () => {
  assert.equal(plight({}, { x: 50, y: 0 }, 0.3, fright, 12, lengths), null);
  assert.equal(plight({}, near, 0.3, PEACE, 12, lengths), null);
});
