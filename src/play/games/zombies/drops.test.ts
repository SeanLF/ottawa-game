import assert from "node:assert/strict";
import { test } from "node:test";
import { type Downed, gives, sizeAt } from "./drops.ts";

const one: Downed = { grown: true, big: false, missing: 1, takes: true, dry: 0, row: 0, lot: 0.9, which: 0.2 };
test("children and animals never leave anything, whatever else is true", () => {
  for (const big of [true, false])
    for (const dry of [0, 99])
      for (const row of [0, 10]) assert.equal(gives({ ...one, grown: false, lot: 0, big, dry, row }, 1), null);
});
test("a big one, a long row and a long wait always bring something, the others by their share", () => {
  assert.equal(gives(one, 0.14), null);
  for (const sure of [{ big: true }, { row: 10 }, { dry: 9 }, { lot: 0.1 }])
    assert.equal(gives({ ...one, ...sure }, 0.14), "heart");
});
test("no heart for somebody unhurt, no rounds for a bat, and a heart when he needs it most", () => {
  const sure = { ...one, big: true };
  assert.equal(gives({ ...sure, missing: 0 }, 0), "rounds");
  assert.equal(gives({ ...sure, missing: 0, takes: false }, 0), null);
  assert.equal(gives({ ...sure, takes: false, which: 0.9 }, 0), "heart");
  assert.equal(gives({ ...sure, missing: 4, which: 0.9 }, 0), "heart");
});
test("it is gone when its time is up", () =>
  assert.deepEqual(
    [0, 5, 25, 40].map((age) => sizeAt(age, 25)),
    [0, 1, 0, 0],
  ));
