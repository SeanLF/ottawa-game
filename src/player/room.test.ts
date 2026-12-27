import assert from "node:assert/strict";
import { test } from "node:test";
import { passes } from "./room.ts";

const south = (_: number, y: number) => y < 0,
  corner = (x: number, y: number) => y < 0 || x > 0;
const reached = (wall: typeof south, x: number, y: number, dx: number, dy: number) => {
  for (let k = 0; k < 100; k += 1) {
    if (passes(wall, x, y, x + dx, y)) x += dx;
    if (passes(wall, x, y, x, y + dy)) y += dy;
  }
  return [x, y];
};

test("somebody pushed right against a wall can walk away from it and along it, but not into it", () => {
  assert.ok(reached(south, 0, 0.1, 0, 0.05)[1] > 4.9);
  assert.ok(reached(south, 0, 0.1, 0.05, 0)[0] > 4.9);
  assert.ok(reached(south, 0, 0.1, 0, -0.05)[1] >= 0.1);
});
test("somebody pushed into a corner gets out", () => {
  const [x, y] = reached(corner, -0.1, 0.1, -0.05, 0.05);
  assert.ok(x < -4.9 && y > 4.9);
});
test("an ordinary walk ends half a metre before the wall", () => {
  const [, y] = reached(south, 0, 3, 0, -0.05);
  assert.ok(y >= 0.5 && y < 0.56);
});
test("somebody inside a wall may walk out", () => assert.ok(reached(south, 0, -2, 0, 0.05)[1] > 2.9));
