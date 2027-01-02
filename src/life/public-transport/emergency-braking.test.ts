import assert from "node:assert/strict";
import { test } from "node:test";
import { braking } from "./emergency-braking.ts";

test("a bus brakes within the available gap and stays open even between stops", () => {
  const stops = new Float64Array([0, 200]),
    before = { s: 30, v: 12, stop: -1, door: 0 };
  let now = before;
  for (let k = 0; k < 180; k += 1) now = braking(now, 1 / 60, 3.5, 38, stops);
  assert.deepEqual(now, { s: 38, v: 0, stop: -1, door: 1 });
  assert.deepEqual(braking(now, 1, 3.5, 38, stops), now);
});
