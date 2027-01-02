import assert from "node:assert/strict";
import { test } from "node:test";
import { isBin, openCountry, ridingAs } from "./rules.ts";

test("to an animal he rides what he rides, and laced skates count as riding", () => {
  assert.equal(ridingAs("bike", false), "bike");
  assert.equal(ridingAs(null, true), "skates");
  assert.equal(ridingAs(null, false), null);
});

test("animals take food from bins and sorting stations only", () => {
  assert.deepEqual(["bin", "sorting", "bench"].map(isBin), [true, true, false]);
});

test("it is open country only where no block stands or is on its way", () => {
  assert.equal(openCountry(false, false, true), true);
  assert.equal(openCountry(true, false, true), false);
  assert.equal(openCountry(false, true, true), false);
  assert.equal(openCountry(false, false, false), false);
});
