import assert from "node:assert/strict";
import { test } from "node:test";
import { LATER, laidAs } from "./lane.ts";

test("only a path on a bridge that came later gets the mark", () => {
  assert.equal(laidAs(5, true, true), 5 + LATER);
  assert.equal(laidAs(5, true, false), 5);
  assert.equal(laidAs(5, false, true), 5);
});
test("the mark leaves the kind itself to be read", () => {
  for (let kind = 0; kind < LATER; kind += 1) {
    assert.equal(laidAs(kind, true, true) - LATER, kind);
    assert.equal(laidAs(kind, true, true) % 4, kind % 4);
  }
});
