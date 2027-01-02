import assert from "node:assert/strict";
import { test } from "node:test";
import { nextHour } from "./hour-steps.ts";

test("the hour steps along the day's stops, wrapping at both ends", () => {
  assert.equal(nextHour(0, 1), 3);
  assert.equal(nextHour(12, 1), 15);
  assert.equal(nextHour(22.5, 1), 0);
  assert.equal(nextHour(23, 1), 0);
  assert.equal(nextHour(0, -1), 22.5);
  assert.equal(nextHour(12, -1), 9.6);
  assert.equal(nextHour(9.61, -1), 8);
  assert.equal(nextHour(9.61, 1), 12);
  assert.equal(nextHour(22.5, -1), 21);
});
