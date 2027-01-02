import assert from "node:assert/strict";
import { test } from "node:test";
import { inside, ownerAt, partsOf, type Row } from "./building-footprint.ts";

const box = (x: number, y: number, size: number, whose: number, from = 0): number[] =>
  [
    [x, y, x + size, y],
    [x + size, y, x + size, y + size],
    [x + size, y + size, x, y + size],
    [x, y + size, x, y],
  ].flatMap((r) => [...r, from, from + 9, 70, whose]);
const block = {
  own: [501, 502],
  edges: new Float32Array([...box(0, 0, 10, 0), ...box(3, 3, 4, 0, 9), ...box(20, 0, 10, 1)]),
};
test("a point on a wall or a roof tells which building it is, the street tells none", () => {
  assert.equal(ownerAt([block], 10.2, 5), 501);
  assert.equal(ownerAt([block], 19.9, 5), 502);
  assert.equal(ownerAt([block], 1.5, 5), 501);
  assert.equal(ownerAt([block], 25, 5), 502);
  assert.equal(ownerAt([block], 15, 5), null);
});
test("a courtyard is outside its building", () => {
  const rows = [...box(0, 0, 10, 0), ...box(3, 3, 4, 0)],
    ring = Array.from({ length: 8 }, (_, k) => rows.slice(k * 8, k * 8 + 4) as Row);
  assert.equal(inside(ring, 1, 5), true);
  assert.equal(inside(ring, 5, 5), false);
});
test("a building in two parts is found whole", () => {
  assert.equal(
    partsOf(new Float32Array([...box(0, 0, 10, 0), ...box(20, 0, 5, 1), ...box(40, 0, 5, 2)]), [-7, 8, -7], -7).length,
    8,
  );
});
