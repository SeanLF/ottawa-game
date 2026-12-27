import assert from "node:assert/strict";
import test from "node:test";
import { around, keepOut } from "./around.ts";
import { offPosts } from "./room.ts";

keepOut([
  [
    [0, 0],
    [30, 0],
    [30, 20],
    [0, 20],
  ],
]);
test("a person who walks against a model in the open stays outside it, and gets along its wall", () => {
  let x = 10,
    y = -4;
  for (let k = 0; k < 400; k += 1) {
    [x, y] = offPosts(around(x, y, 1.6), x + 0.02, y + 0.04);
    assert.ok(y < 0, `inside at ${x}, ${y}`);
  }
  assert.ok(x > 15 && y > -0.7);
});
test("nothing holds a person off farther away", () => assert.deepEqual(around(10, -5, 1.6), []));
