import assert from "node:assert/strict";
import { test } from "node:test";
import { dash, type Ground } from "./fast-travel.ts";

const flat: Ground = {
  height: () => 0,
  far: () => 0,
  deck: () => null,
  solid: () => false,
  known: () => false,
  above: () => 0,
  ready: () => true,
  clearSpot: (x, y) => [x, y],
};
const walks = [[1, 0, 1, 0, 0, 0, 100, 0]];

test("a phone builds the walking network for its first run", async () => {
  const run = dash(Promise.resolve(walks), true, flat);
  assert.equal(run.known(), false);
  assert.equal(run.plan({ x: 0, y: 2 }, { x: 100, y: 2 }, null), null);
  await null;
  assert.equal(run.known(), true);
  const way = run.plan({ x: 0, y: 2 }, { x: 100, y: 2 }, null);
  assert.ok(way && way.long > 90);
});
