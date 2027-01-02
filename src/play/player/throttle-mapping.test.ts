import assert from "node:assert/strict";
import { test } from "node:test";
import { geared, type Steers } from "./throttle-mapping.ts";

test("the right trigger is faster in everything he steers, and the left one never is", () => {
  for (const seat of ["ride", "plane", "air"] as Steers[]) {
    assert.ok(geared(seat, 1, 1, 50).hurry, seat);
    assert.ok(!geared(seat, 1, 0, 50).hurry, seat);
    assert.ok(!geared(seat, 1, -1, 50).hurry, seat);
  }
});
test("in a plane the triggers are the throttle and the brake and never pull the nose up", () => {
  assert.deepEqual(geared("plane", 0, 0.5, 0), { ahead: 0.5, up: 0, hurry: false });
  assert.equal(geared("plane", 0, -1, 300).ahead, -1);
  assert.equal(geared("plane", 1, 1, 300).up, 0);
});
test("what hovers rises straight up while the stick rests, and gets over the trees before the trigger is only speed", () => {
  assert.deepEqual(geared("air", 0, 1, 50), { ahead: 0, up: 1, hurry: false });
  assert.equal(geared("air", 1, 1, 3).up, 1);
  assert.equal(geared("air", 1, 1, 50).up, 0);
  assert.equal(geared("feet", 1, 1, 0).up, 1);
});
test("a helicopter takes off with the right trigger and comes down with the left one, standing still or on its way", () => {
  for (const ahead of [0, 1])
    for (const up of [-1, 1]) assert.deepEqual(geared("rotor", ahead, up, 50), { ahead, up, hurry: false });
});
