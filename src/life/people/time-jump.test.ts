import assert from "node:assert/strict";
import { test } from "node:test";
import { timeJump } from "./time-jump.ts";

const was = { x: 0, y: 0, hour: 10, month: 5 };

test("standing still at the same time is no jump and no turn", () => {
  const change = timeJump(was, { ...was });
  assert.equal(change.far, false);
  assert.equal(change.jumped, false);
  assert.equal(change.turned, false);
  assert.deepEqual(change.now, was);
});
test("a far move or a turn of the day or month is seen apart", () => {
  const moved = timeJump(was, { ...was, x: 41 });
  assert.equal(moved.far, true);
  assert.equal(moved.jumped, true);
  assert.equal(moved.turned, false);
  const hour = timeJump(was, { ...was, hour: 11 });
  assert.equal(hour.far, false);
  assert.equal(hour.jumped, true);
  assert.equal(hour.turned, true);
  const month = timeJump(was, { ...was, month: 6 });
  assert.equal(month.far, false);
  assert.equal(month.jumped, false);
  assert.equal(month.turned, true);
});
test("small and whole-day hour changes follow the read clock", () => {
  const small = timeJump(was, { ...was, hour: 10.2 });
  assert.equal(small.jumped, true);
  assert.equal(small.turned, false);
  const day = timeJump(was, { ...was, hour: 34 });
  assert.equal(day.jumped, false);
  assert.equal(day.turned, false);
});
