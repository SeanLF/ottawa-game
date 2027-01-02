import assert from "node:assert/strict";
import test from "node:test";
import { offPosts } from "./body-collision.ts";
import { around, keepOut } from "./nearby-outlines.ts";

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

test("each metre of an outline ends where the model drawn there ends, and a gap overhead is not part of it", async () => {
  const wall = (x0: number, x1: number, low: number, high: number): number[] => [
      ...[x0, 200, low, x1, 200, low, x1, 200, high],
      ...[x0, 200, low, x1, 200, high, x0, 200, high],
    ],
    at = (x: number) => around(x, 200, 0.1)[0].span?.top;
  const crown = keepOut([
    [
      [200, 200],
      [210, 200],
      [210, 212],
      [200, 212],
    ],
  ]);
  assert.equal(at(202.5), Infinity);
  await crown(Float32Array.from([...wall(200, 205, 50, 50.5), ...wall(205, 210, 50, 52), ...wall(200, 210, 54, 55)]));
  assert.equal(at(202.5), 50.5);
  assert.equal(at(207.5), 52);
  assert.equal(around(210, 206, 0.1)[0].span?.top, 52);
});
