import assert from "node:assert/strict";
import { test } from "node:test";
import { offPosts } from "../../../base/core/body-collision.ts";
import { walkersNear } from "./walkers.ts";

const crowds = [
    {
      level: 1,
      people: [
        { x: 10, y: 0 },
        { x: 40, y: 0 },
      ],
    },
    { level: 2, people: [{ x: 0.1, y: 0 }] },
  ],
  ME = 0.25;

test("whoever walks towards somebody on his floor stops in front of him and never passes through", () => {
  let x = 8,
    y = 0;
  for (let k = 0; k < 200; k += 1) {
    x += 0.05;
    [x, y] = offPosts(walkersNear(crowds, 1, x, y), x, y, ME);
  }
  assert.ok(x < 10, `he came through and stands at ${x}`);
});
test("a step to the side is enough to get past", () => {
  let x = 8,
    y = 0.05;
  for (let k = 0; k < 200; k += 1) {
    x += 0.05;
    [x, y] = offPosts(walkersNear(crowds, 1, x, y), x, y, ME);
  }
  assert.ok(x > 11, `he hangs at ${x}, ${y}`);
});
test("people on another floor are not in his way", () => {
  assert.deepEqual(walkersNear(crowds, 1, 0, 0), []);
  assert.equal(walkersNear(crowds, 2, 0, 0).length, 1);
});
test("somebody below is in his way only as high as he is", () => {
  const all = walkersNear(crowds, 2, 0, 0, [{ x: 0.2, y: 0, r: 0.2 }]),
    off = (up: number): boolean => offPosts(all, 0, 0, ME, { floor: 0, up, high: 1.7 })[0] !== 0;
  assert.ok(off(0) && off(1.7));
  assert.equal(off(1.9), false);
});
