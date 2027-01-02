import assert from "node:assert/strict";
import { test } from "node:test";
import { covers, emptied, isEmpty, recall, siteOf } from "./removed-buildings.ts";

const HALL = 415389923,
  walls = Float32Array.from(
    [
      [0, 0, 20, 0],
      [20, 0, 20, 10],
      [20, 10, 0, 10],
      [0, 10, 0, 0],
    ].flatMap((r) => [...r, 0, 7, 70, 1]),
  );
test("a station house that is not drawn holds nobody off, up to its walls", () => {
  assert.equal(isEmpty(HALL), true);
  assert.equal(emptied(10, 5), false);
  recall([7, HALL], walls);
  assert.deepEqual([emptied(10, 5), emptied(-0.5, 5), emptied(-3, 5)], [true, true, false]);
});
test("the steps of the Supreme Court are no house", () => {
  assert.equal(isEmpty(953823790), true);
});
test("any other house stays", () => {
  recall(
    [7, 8],
    Float32Array.from(walls, (v, k) => (k % 8 < 4 ? v + 100 : v)),
  );
  assert.equal(emptied(110, 105), false);
});
test("a yard inside the walls of an angled house is not part of it", () => {
  const angled = siteOf([
    [0, 0, 20, 0],
    [20, 0, 20, 4],
    [20, 4, 4, 4],
    [4, 4, 4, 20],
    [4, 20, 0, 20],
    [0, 20, 0, 0],
  ]);
  assert.deepEqual([covers(angled, 2, 15), covers(angled, 12, 12)], [true, false]);
});
test("the open market stands on ByWard Market Square are no houses", () => {
  for (const id of [167637391, 167637395, 167637398]) assert.equal(isEmpty(id), true);
  assert.equal(isEmpty(452702787), false, "60 ByWard Market Square, where EQ3 is, stays");
});
