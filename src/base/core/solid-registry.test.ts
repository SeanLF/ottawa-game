import assert from "node:assert/strict";
import { test } from "node:test";
import { type Box, solids } from "./solid-registry.ts";

test("indexed and broad sources preserve visibility, reach and registration order across cells", () => {
  const store = solids();
  let visible = true;
  const add = (id: number, box?: Box, stands = () => true) =>
    store.add(
      { top: () => id, under: () => -id, holds: () => false, near: () => ({ edges: Float32Array.of(id) }) },
      stands,
      box,
    );
  const near = (x: number) => store.near(x, -2).map(({ edges }) => edges?.[0]);
  add(1, [-49, -4, -47, 0], () => visible);
  add(2);
  add(3, [-51, -4, -49, 0]);
  add(4, [-10000, -10000, 10000, 10000]);
  assert.deepEqual(near(-52), []);
  store.settle(-52, -2, 0);
  visible = false;
  assert.deepEqual(near(-52), [1, 2, 3, 4]);
  assert.deepEqual(near(-25), [1, 2, 4]);
  assert.equal(store.top(5000, 5000, 0), 4);
  assert.equal(store.under(10001, 10001, 0), -2);
  store.settle(-52, -2, 0);
  assert.deepEqual(near(-52), [2, 3, 4]);
});
test("a source that is taken away is gone from every cell, and the others stay", () => {
  const store = solids(),
    add = (id: number, box?: Box) =>
      store.add({ top: () => id, under: () => Infinity, holds: () => false, near: () => ({}) }, () => true, box);
  add(1, [0, 0, 200, 10]);
  const offs = [add(2, [0, 0, 200, 10]), add(3)];
  store.settle(5, 5, 0);
  assert.deepEqual([store.top(5, 5, 0), store.top(150, 5, 0)], [3, 3]);
  for (const off of offs) off();
  store.settle(5, 5, 0);
  assert.deepEqual([store.top(5, 5, 0), store.top(150, 5, 0), store.here(-500, 5)], [1, 1, false]);
});
test("a porch beside a building of its own shape does not speak for the whole building", () => {
  const store = solids(),
    silent = { top: () => -Infinity, under: () => Infinity, holds: () => false, near: () => ({}) };
  store.add(silent, () => true, [0, 0, 20, 20]);
  store.add({ ...silent, whole: true }, () => true, [10, 0, 20, 20]);
  store.settle(5, 5, 0);
  assert.deepEqual([store.here(5, 5), store.building(5, 5), store.building(15, 5)], [true, false, true]);
});
