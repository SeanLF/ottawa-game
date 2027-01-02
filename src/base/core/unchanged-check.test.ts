import assert from "node:assert/strict";
import { test } from "node:test";
import { sameAsBefore } from "./unchanged-check.ts";

test("a list is the same only while its length and every entry are", () => {
  const same = sameAsBefore(),
    one = {};
  assert.equal(same([]), false);
  assert.equal(same([]), true);
  assert.equal(same([1, one]), false);
  assert.equal(same([1, one]), true);
  assert.equal(same([1.000001, one]), false);
  assert.equal(same([1.000001, {}]), false);
  assert.equal(same([1.000001]), false);
});
