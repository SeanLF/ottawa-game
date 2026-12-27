import assert from "node:assert/strict";
import { test } from "node:test";
import { type Box, nearest } from "./rove.ts";

const tile = (column: number, row: number): Box => ({
  left: column * 110,
  top: row * 110,
  right: column * 110 + 100,
  bottom: row * 110 + 100,
});
/** Three rows of tiles, as in the inventory: six weapons, thirteen rides on two rows. */
const tiles = [
  ...[0, 1, 2, 3, 4, 5].map((c) => tile(c, 0)),
  ...[0, 1, 2, 3, 4, 5, 6].map((c) => tile(c, 1)),
  ...[0, 1].map((c) => tile(c, 2)),
];
const go = (from: number, way: [-1 | 0 | 1, -1 | 0 | 1]) => {
  const others = tiles.filter((_, n) => n !== from),
    to = nearest(others, tiles[from], way);
  return to === null ? null : tiles.indexOf(others[to]);
};
test("a push goes to the neighbour on that side", () => {
  assert.deepEqual([go(1, [1, 0]), go(1, [-1, 0]), go(1, [0, -1]), go(8, [0, 1])], [2, 0, 7, 2]);
});
test("down from a tile with nothing under it goes to the nearest one of the next row", () => {
  assert.equal(go(12, [0, -1]), 14);
});
test("at the edge he stays where he is", () => {
  assert.deepEqual([go(0, [0, 1]), go(0, [-1, 0]), go(12, [1, 0]), go(13, [0, -1])], [null, null, null, null]);
});
