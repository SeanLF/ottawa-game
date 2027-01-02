import assert from "node:assert/strict";
import { test } from "node:test";
import { met, over } from "./bridge-levels.ts";

const BRIDGE = 72.6,
  STREET = 66.9;
test("a car on the street under a bridge is no wall for whoever drives over it, and the other way round", () => {
  assert.equal(met(BRIDGE, STREET), false);
  assert.equal(met(STREET, BRIDGE), false);
});
test("a car before him is met, also on a steep street and when he hops", () => {
  for (const his of [STREET, STREET + 1.6, STREET - 1.6]) assert.equal(met(his, STREET), true);
});
test("what has no known height still stops him", () => {
  assert.equal(met(BRIDGE, undefined), true);
  assert.equal(met(BRIDGE, null), true);
  assert.equal(met(null, STREET), true);
});
test("a house under a bridge does not stop him on it, but it does on the street", () => {
  const house = 4;
  assert.ok(over(STREET, BRIDGE, BRIDGE, 0) > house);
  assert.ok(over(STREET, BRIDGE, STREET, 0) < house);
  assert.equal(over(STREET, null, STREET, 0), 0);
});
