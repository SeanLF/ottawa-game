import assert from "node:assert/strict";
import { test } from "node:test";
import { type Box, solids } from "./solids.ts";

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
