import assert from "node:assert/strict";
import { test } from "node:test";
import { lifted, shown, twoSided, wallTint } from "./shape.ts";

test("a wall stands as high as the vertex shader raised it", () => {
  assert.deepEqual(
    [
      ...lifted({
        position: new Float32Array([1, 60, 2, 1, 60, 2]),
        how: new Float32Array([0, 5, 12, -3, 0, 5, 12, 12]),
      }),
    ],
    [1, 57, 2, 1, 72, 2],
  );
});
test("walls that stand in Solarpunk only are left out, also of houses that the 1890s did not have", () => {
  const who = (kind: number) => shown({ position: new Float32Array(3), who: new Float32Array([0, kind, 0, 0]) }, 0);
  assert.deepEqual([who(0.3), who(4.3), who(8.3), who(12.3)], [true, false, true, false]);
});
test("a painted wall keeps its paint", () => {
  assert.deepEqual(wallTint(3, -1 - 0xff0000).map(Math.round), [1, 0, 0]);
});
test("the second side has its own corners and turns the other way round", () => {
  assert.deepEqual([...twoSided(new Uint32Array([0, 1, 2]), 3)], [0, 1, 2, 3, 5, 4]);
});
