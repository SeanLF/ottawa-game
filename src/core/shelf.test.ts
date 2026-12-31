import assert from "node:assert/strict";
import { test } from "node:test";
import { shelved } from "./shelf.ts";

const lists = {
  "0,0": [
    [1, 2.5, null, "a sign"],
    [3, -4],
  ],
  "0,1": [[5]],
};

test("a shelved list reads as it was, and stays the same array once read", () => {
  const shelf = shelved<unknown[]>(lists);
  assert.deepEqual(shelf["0,0"], lists["0,0"]);
  assert.equal(shelf["0,0"], shelf["0,0"]);
  assert.equal(shelf["9,9"], undefined);
});

test("every list is there to walk, and a new one can be added", () => {
  const shelf = shelved<unknown[]>(lists);
  (shelf["0,1"] ?? []).push([6]);
  shelf["2,2"] ??= [];
  assert.deepEqual(Object.keys(shelf), ["0,0", "0,1", "2,2"]);
  assert.deepEqual(Object.values(shelf), [lists["0,0"], [[5], [6]], []]);
});
