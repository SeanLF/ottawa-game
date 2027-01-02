import assert from "node:assert/strict";
import { test } from "node:test";
import { races, stands } from "./race-dates.ts";

const at = { month: 2, day: 11, frozen: true, city: "today" };
test("the track stands in February and up to the seventh of March, in Today and in Solarpunk", () => {
  for (const now of [at, { ...at, day: 1 }, { ...at, month: 3, day: 7 }, { ...at, city: "solarpunk" }])
    assert.ok(stands(now));
  for (const now of [
    { ...at, month: 1, day: 31 },
    { ...at, month: 3, day: 8 },
    { ...at, month: 12 },
    { ...at, frozen: false },
    { ...at, city: "cyberpunk" },
    { ...at, city: "old" },
  ])
    assert.ok(!stands(now), JSON.stringify(now));
});
test("the races run from six to nine in the evening", () => {
  assert.deepEqual([17.9, 18, 20.9, 21].map(races), [false, true, true, false]);
});
