import assert from "node:assert/strict";
import { test } from "node:test";
import { hides, lighter } from "./full-screen-map.ts";
import levels from "./levels.json" with { type: "json" };

test("the large map of a phone has at most two points each way and keeps the tiles of one zoom level", () => {
  const { chart } = levels.phone;
  assert.deepEqual(lighter(true, chart, 3), { pixelRatio: 2, maxTileCacheZoomLevels: 1 });
  assert.equal(lighter(true, chart, 1).pixelRatio, 1);
  assert.deepEqual(lighter(false, chart, 3), {});
});
test("the city is not drawn while the large map of a phone covers it, and is drawn for a page over it", () => {
  assert.equal(hides(true, "large"), true);
  assert.equal(hides(true, "large", true), false);
  assert.equal(hides(true, "small"), false);
  assert.equal(hides(false, "large"), false);
});
