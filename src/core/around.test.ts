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

test("model edges reach across cell seams and keep their registration order", () => {
  let closed = true;
  keepOut(
    [
      [
        [60, -20],
        [63, -20],
        [63, -10],
        [60, -10],
      ],
    ],
    () => closed,
  );
  keepOut([
    [
      [61, -20],
      [63.5, -20],
      [63.5, -10],
      [61, -10],
    ],
  ]);
  assert.deepEqual(
    around(64.5, -15, 2).map(({ x }) => x),
    [63, 63.5],
  );
  closed = false;
  assert.deepEqual(
    around(64.5, -15, 2).map(({ x }) => x),
    [63.5],
  );
  assert.deepEqual(
    around(80, -15, 17).map(({ x }) => x),
    [63.5],
  );
});
