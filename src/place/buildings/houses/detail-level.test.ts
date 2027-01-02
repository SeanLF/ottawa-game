import assert from "node:assert/strict";
import { test } from "node:test";
import { emptied, type Form, fits, stateOf } from "./detail-level.ts";

test("a block without houses is never waited for", () => {
  assert.equal(stateOf(0, null, false), "none");
  assert.equal(stateOf(0, null, true), "none");
});
test("houses are in the making until the block is read and the form for this distance stands", () => {
  assert.equal(stateOf(3, null, false), "making");
  assert.equal(stateOf(3, { far: 10, form: null }, false), "making");
  assert.equal(stateOf(3, { far: 10, form: "plain" }, false), "making");
  assert.equal(stateOf(3, { far: 10, form: "deep" }, false), "made");
  assert.equal(stateOf(3, { far: 200, form: "deep" }, false), "making");
  assert.equal(stateOf(3, { far: 200, form: "plain" }, false), "made");
  assert.equal(stateOf(3, { far: 200, form: "bare" }, false), "making");
  assert.equal(stateOf(3, { far: 400, form: "plain" }, false), "making");
  assert.equal(stateOf(3, { far: 400, form: "bare" }, false), "made");
});
test("on the edge between two rings houses keep the form they have, so that a step back and forth builds nothing", () => {
  for (const [far, forms] of [
    [85, ["deep", "plain"]],
    [260, ["plain", "bare"]],
  ] as const)
    for (const form of forms) assert.equal(stateOf(1, { far, form }, false), "made", `${form} at ${far}`);
});
test("the farther away, the less a house shows, whatever it had", () => {
  const steps: Form[] = ["deep", "plain", "bare"];
  for (const had of [null, ...steps]) {
    let last = 0;
    for (let far = 0; far < 600; far += 5) {
      const now = steps.indexOf(fits(far, had));
      assert.ok(now >= last);
      last = now;
    }
    assert.equal(last, 2);
  }
});
test("when the worker is gone nothing is in the making: what stands stays, the rest never comes", () => {
  assert.equal(stateOf(3, null, true), "none");
  assert.equal(stateOf(3, { far: 10, form: null }, true), "none");
  assert.equal(stateOf(3, { far: 10, form: "plain" }, true), "made");
});

test("back in the city of today no house of 1893 stays on a block that has none today", () => {
  const old = { lots: [1, 2] },
    lawn = { lots: [] },
    street = { lots: [3] };
  assert.equal(emptied(old, lawn), true);
  assert.equal(emptied(old, undefined), true);
  assert.equal(emptied(old, old), false);
  assert.equal(emptied(old, street), false, "its new houses replace them, so the street is never bare");
});
