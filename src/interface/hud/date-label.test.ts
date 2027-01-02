import assert from "node:assert/strict";
import { test } from "node:test";
import { whenOf } from "./date-label.ts";

const boxing = { year: 2026, month: 12, day: 26 };
test("the clock over the map never shows a 60th minute and turns with midnight", () => {
  assert.match(whenOf(boxing, 0.35, false), /26.*, 00:21$/);
  assert.match(whenOf(boxing, 13.9999, false), /, 13:59$/);
  assert.match(whenOf(boxing, 9.1, false), /, 09:06$/);
  assert.match(whenOf(boxing, 24, false), /, 00:00$/);
});
test("in the 1890s it says the year", () => {
  assert.match(whenOf(boxing, 8, true), /1893/);
  assert.doesNotMatch(whenOf(boxing, 8, false), /1893|2026/);
});
