import assert from "node:assert/strict";
import { test } from "node:test";
import { doorNear } from "./shelter.ts";

const shop = [0, 10, 8, 10, 0, 3, "Shop", "cafe"] as const;
test("the way in points away from whoever stands in front, on either side of the wall", () => {
  assert.deepEqual(doorNear(4, 6, [shop], 9)?.into.map((v) => Math.round(v) + 0), [0, 1]);
  assert.deepEqual(doorNear(4, 14, [shop], 9)?.into.map((v) => Math.round(v) + 0), [0, -1]);
  assert.deepEqual(doorNear(4, 6, [[8, 10, 0, 10]], 9)?.into.map((v) => Math.round(v) + 0), [0, 1]);
});
test("nobody goes in at the very corner of a shop, nor past the zombie", () => {
  assert.equal(doorNear(-3, 9, [shop], 9)?.x, 1.6);
  assert.equal(doorNear(4, 6, [shop], 9, { x: 4, y: 8 }), null);
  assert.ok(doorNear(4, 6, [shop], 9, { x: 4, y: 1 }));
  assert.equal(doorNear(4, -5, [shop], 9), null);
});
