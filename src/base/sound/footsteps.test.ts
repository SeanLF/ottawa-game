import assert from "node:assert/strict";
import { test } from "node:test";
import { groundOf, trod, type Under, weight } from "./footsteps.ts";

const plain: Under = {
  room: false,
  ice: false,
  deck: false,
  roof: false,
  on: "bare",
  snow: 0,
  dream: false,
  past: false,
};
test("the ground under his feet has its own sound in each time and season", () => {
  assert.equal(groundOf({ ...plain, on: "road" }), "asphalt");
  assert.equal(groundOf({ ...plain, on: "road", past: true }), "earth");
  assert.equal(groundOf({ ...plain, on: "slab", past: true }), "wood");
  assert.equal(groundOf({ ...plain, on: "way", dream: true }), "gravel");
  assert.equal(groundOf({ ...plain, on: "road", snow: 1 }), "asphalt", "the roads are cleared");
  assert.equal(groundOf({ ...plain, snow: 1 }), "snow");
  assert.equal(groundOf({ ...plain, snow: 1, room: true }), "inside");
  assert.equal(groundOf({ ...plain, on: "water" }), null);
  assert.equal(groundOf({ ...plain, on: "water", deck: true }), "asphalt", "a bridge carries him over water");
});
test("each foot is heard once in a row of his walk, forwards and backwards, at any frame rate", () => {
  for (const act of ["walk", "run"])
    for (const step of [0.013, 0.05, 0.11, -0.03]) {
      let at = 0.3,
        heard = 0,
        last: number | null = null;
      for (let k = 0; k < Math.round(10 / Math.abs(step)); k += 1) {
        const next = (at + step + 1) % 1,
          foot = trod(act, at, next);
        if (foot !== null) {
          assert.notEqual(foot, last);
          last = foot;
          heard += 1;
        }
        at = next;
      }
      assert.ok(Math.abs(heard - 20) <= 1, `${act} ${step}: ${heard}`);
    }
  assert.equal(trod("stand", 0, 0.1), null);
});
test("a run is heard more than a walk", () => {
  assert.ok(weight(1.4) < weight(3) && weight(5) === 1 && weight(9) === 1);
});
