import assert from "node:assert/strict";
import test from "node:test";
import { lost } from "./missing-nodes.ts";

test("a building that loses much of its shape is refused", () => {
  for (const [before, now] of [
    [989, 609],
    [6409, 3561],
    [4606, 2964],
    [2889, 2403],
  ])
    assert.match(lost(before, now) ?? "", /^lost /);
});

test("a building that loses less than seven percent is accepted", () => {
  assert.equal(lost(1102, 1048), null);
});

test("a gain is always accepted", () => {
  assert.equal(lost(1000, 1200), null);
});

test("a building without a version before is accepted", () => {
  assert.equal(lost(null, 600), null);
  assert.equal(lost(undefined, 600), null);
});

test("a row may allow a larger share and give its reason", () => {
  assert.equal(lost(1000, 800, 0.2), null);
  assert.match(lost(1000, 700, 0.2, "walls redrawn") ?? "", /walls redrawn$/);
});
