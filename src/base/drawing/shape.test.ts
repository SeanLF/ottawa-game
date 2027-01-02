import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, type BufferGeometry, CylinderGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { box, join, rod } from "./shape.ts";

const same = (made: BufferGeometry, old: BufferGeometry): void => {
  assert.deepEqual(Object.keys(made.attributes).sort(), Object.keys(old.attributes).sort());
  for (const [name, oldAt] of Object.entries(old.attributes)) {
    const madeAt = made.attributes[name];
    assert.equal(madeAt.itemSize, oldAt.itemSize, name);
    assert.equal(madeAt.count, oldAt.count, name);
    assert.deepEqual(Array.from(madeAt.array), Array.from(oldAt.array), name);
  }
  assert.deepEqual(made.index ? Array.from(made.index.array) : null, old.index ? Array.from(old.index.array) : null);
};
const oldFormsBlock = (
  [wide, high, deep]: readonly [number, number, number],
  [x, y, z]: readonly [number, number, number],
  [tip, turn, lean]: readonly [number, number, number],
): BufferGeometry => new BoxGeometry(wide, high, deep).rotateZ(lean).rotateX(tip).rotateY(turn).translate(x, y, z);
const oldRod = (low: number, high: number, from: number, to: number, sides: number, open = false): BufferGeometry =>
  new CylinderGeometry(high, low, to - from, sides, 1, open).translate(0, (from + to) / 2, 0);
const oldStick = (
  long: number,
  r: number,
  [a, b, c]: readonly [number, number, number],
  way: "x" | "y" | "z" = "x",
  sides = 6,
): BufferGeometry => {
  const g = new CylinderGeometry(r, r, long, sides);
  if (way === "x") g.rotateZ(Math.PI / 2);
  if (way === "z") g.rotateX(Math.PI / 2);
  return g.translate(a, b, c);
};
test("box matches the old block for size, place and turn", () => {
  for (const [size, at, turn] of [
    [
      [1, 2, 3],
      [4, 5, 6],
      [0, 0, 0],
    ],
    [
      [0.3, 0.7, 1.1],
      [-2, 0.5, 3],
      [0.2, 0.4, 0.6],
    ],
    [
      [2, 0.1, 0.2],
      [1, 2, 3],
      [0, Math.PI / 2, 0],
    ],
  ] as const)
    same(box(size, { at, turn }), oldFormsBlock(size, at, turn));
});
test("box matches an unrotated timber block", () => {
  same(
    box([1.9, 1, 2.3], { at: [5, 1.5, -3], turn: [0, 0.4, 0] }),
    new BoxGeometry(1.9, 1, 2.3).rotateY(0.4).translate(5, 1.5, -3),
  );
});
test("rod matches the old lamp and stick cylinders", () => {
  same(rod(0.12, 0.15, 0.32, { at: [0, 0.16, 0], sides: 8, open: true }), oldRod(0.15, 0.12, 0, 0.32, 8, true));
  same(
    rod(0.04, 0.04, 1.0, { at: [-0.7, 0.3, 0], turn: [Math.PI / 2, 0, 0], sides: 5 }),
    oldStick(1.0, 0.04, [-0.7, 0.3, 0], "z", 5),
  );
  same(
    rod(0.24, 0.24, 0.07, { at: [0.7, 0.3, 0.45], turn: [Math.PI / 2, 0, 0], sides: 10 }),
    oldStick(0.07, 0.24, [0.7, 0.3, 0.45], "z", 10),
  );
});
test("rod matches the old rotated post", () => {
  same(
    rod(0.11, 0.09, 2.4, { at: [1, 0.5, -2], turn: [0, 0, Math.PI / 2], sides: 7 }),
    new CylinderGeometry(0.11, 0.09, 2.4, 7).rotateZ(Math.PI / 2).translate(1, 0.5, -2),
  );
});
test("join matches mergeGeometries and refuses mixed shapes", () => {
  const parts = [new BoxGeometry(1, 2, 3).translate(4, 5, 6), new BoxGeometry(0.5, 0.5, 0.5).translate(1, 1, 1)];
  same(join(parts), mergeGeometries(parts));
  const bare = new BoxGeometry(1, 1, 1);
  bare.deleteAttribute("uv");
  assert.throws(() => join([new BoxGeometry(1, 2, 3), bare]));
});
