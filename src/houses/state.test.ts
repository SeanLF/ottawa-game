import assert from "node:assert/strict";
import { test } from "node:test";
import { fits, stateOf } from "./state.ts";

test("a block without houses is never waited for", () => {
  assert.equal(stateOf(0, null, false), "none");
  assert.equal(stateOf(0, null, true), "none");
});
test("houses are in the making until the block is read and the version for this distance stands", () => {
  assert.equal(stateOf(3, null, false), "making");
  assert.equal(stateOf(3, { far: 10, fine: null }, false), "making");
  assert.equal(stateOf(3, { far: 10, fine: false }, false), "making");
  assert.equal(stateOf(3, { far: 10, fine: true }, false), "made");
  assert.equal(stateOf(3, { far: 200, fine: true }, false), "making");
  assert.equal(stateOf(3, { far: 200, fine: false }, false), "made");
});
test("on the edge of the near ring houses keep the version they have", () => {
  assert.deepEqual([true, false].map((fine) => fits(85, fine)), [true, false]);
  assert.deepEqual([true, false].map((fine) => stateOf(1, { far: 85, fine }, false)), ["made", "made"]);
});
test("when the worker is gone nothing is in the making: what stands stays, the rest never comes", () => {
  assert.equal(stateOf(3, null, true), "none");
  assert.equal(stateOf(3, { far: 10, fine: null }, true), "none");
  assert.equal(stateOf(3, { far: 10, fine: false }, true), "made");
});
