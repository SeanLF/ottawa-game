import assert from "node:assert/strict";
import { test } from "node:test";
import { iced, taken, without } from "./rink-clearance.ts";

const hall = taken(384, 0, 128);

test("no tree stands on the Rink of Dreams or against its edge", () => {
  assert.ok(hall);
  assert.equal(hall(508, 87), true);
  assert.equal(hall(507.2, 69.6), true);
  assert.equal(hall(507, 60), false);
});
test("a block without a rink keeps everything, at no cost", () => {
  assert.equal(taken(-6000, -6000, 128), null);
  const rows = new Float32Array([1, 2, 3, 4]);
  assert.equal(without(rows, 2, null), rows);
});
test("a tree that goes takes its kind with it, and the others keep theirs", () => {
  const trees = new Float32Array([508, 87, 1, 2, 3, 0, 400, 20, 1, 2, 3, 0]),
    kinds = new Float32Array([7, 9]);
  assert.deepEqual([...without(trees, 6, hall)], [400, 20, 1, 2, 3, 0]);
  assert.deepEqual([...without(kinds, 1, hall, trees, 6)], [9]);
});
test("tables may stand where Rideau Hall has its rink in summer, and in the months of ice they are put away", () => {
  const mask = iced(912, 2702),
    on = (month: number) => ((mask >> (month - 1)) & 1) === 1;
  assert.deepEqual([12, 1, 2, 3].map(on), [true, true, true, true]);
  assert.deepEqual([5, 7, 9, 11].map(on), [false, false, false, false]);
  assert.equal(iced(400, 20), 0);
});
