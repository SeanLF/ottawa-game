import assert from "node:assert/strict";
import { test } from "node:test";
import { backed, type Skin } from "./backing.ts";

const wall = (x0: number, x1: number, z: number): Skin => ({
  xyz: Float32Array.from([x0, 0, z, x1, 0, z, x1, 1, z, x0, 1, z]),
  normal: Float32Array.from([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]),
  list: Uint32Array.from([0, 1, 2, 0, 2, 3]),
});
const bricks = (x0: number, x1: number, z: number): Skin => {
  const all = { xyz: [] as number[], normal: [] as number[], list: [] as number[] };
  for (let x = x0; x < x1 - 0.01; x += 0.1)
    for (let y = 0; y < 0.99; y += 0.1) {
      const at = all.xyz.length / 3;
      all.xyz.push(x, y, z, x + 0.09, y, z, x + 0.09, y + 0.09, z, x, y + 0.09, z);
      for (let k = 0; k < 4; k += 1) all.normal.push(0, 0, 1);
      all.list.push(at, at + 1, at + 2, at, at + 2, at + 3);
    }
  return {
    xyz: Float32Array.from(all.xyz),
    normal: Float32Array.from(all.normal),
    list: Uint32Array.from(all.list),
  };
};
test("a wall behind bricks takes their material and the bricks go", () => {
  const { moved, stays, proud } = backed(bricks(0, 1, 0.05), wall(0, 1, 0));
  assert.deepEqual([moved.length, stays.length, proud.length], [6, 0, 0]);
});
test("a wall without bricks keeps its stone, and bricks without a wall stay", () => {
  const { moved, stays, proud } = backed(bricks(5, 6, 0.05), wall(0, 1, 0));
  assert.equal(moved.length, 0);
  assert.equal(stays.length, 6);
  assert.ok(proud.length === 600);
});
test("bricks behind the stone do not count", () => {
  assert.equal(backed(bricks(0, 1, -0.3), wall(0, 1, 0)).moved.length, 0);
});
