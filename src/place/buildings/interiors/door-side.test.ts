import assert from "node:assert/strict";
import test from "node:test";
import { eyeOutside, past } from "./door-side.ts";
import type { Lane } from "./doorway-lanes.ts";

const lane = { door: { at: [10, 5], out: [0, 1], half: 1.5, street: 0, run: 2, level: 1 } } as unknown as Lane;
test("the street is drawn as long as the eye is before the door, wherever the body stands", () => {
  assert.equal(eyeOutside(lane, [10, 9]), true);
  assert.equal(eyeOutside(lane, [10, 5.95]), true);
  assert.equal(eyeOutside(lane, [10, 5.8]), false);
  assert.equal(eyeOutside(lane, [10, 1]), false);
});
test("an eye far from the door or beside it is not in that doorway", () => {
  assert.equal(eyeOutside(lane, [10, 30]), false);
  assert.equal(eyeOutside(lane, [16, 7]), false);
  assert.ok(past(lane, [10, 5.8]) < 0);
});
