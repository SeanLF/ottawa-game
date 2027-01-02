import assert from "node:assert/strict";
import { test } from "node:test";
import { standingIn } from "./era-pick.ts";

test("the old blocks stand only when the city is old and they have been built", () => {
  const today = new Map([["a", 1]]),
    old = new Map([["a", 2]]);
  assert.equal(standingIn(true, old, today), old);
  assert.equal(standingIn(false, old, today), today);
  assert.equal(standingIn(true, new Map(), today), today);
  assert.equal(standingIn(true, undefined, today), today);
});
