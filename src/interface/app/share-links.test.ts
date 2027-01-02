import assert from "node:assert/strict";
import { test } from "node:test";
import { addressOf, arrived } from "./share-links.ts";

const eye = { x: -177.004, y: 910.126, look: 1.337 + 4 * Math.PI, tilt: -0.02, lift: 0, indoors: null };
test("a link holds the place, the view, the month and the hour, with no more digits than he can see", () => {
  assert.equal(
    addressOf(eye, { dream: false, month: 7, hour: 14.123456, camera: "eyes" }),
    "dream=0&month=7&hour=14.12&x=-177&y=910.13&look=1.337&lift=0&tilt=-0.02&camera=eyes",
  );
});
test("a level of the shopping centre is in it, also level 0", () => {
  assert.match(addressOf({ ...eye, indoors: 0 }, { dream: true, month: 12, hour: 9 }), /^dream=1&.*&indoors=0$/);
});
test("after arriving only the words that are no spot stay in the address", () => {
  assert.equal(
    arrived(`?${addressOf({ ...eye, indoors: 2 }, { dream: false, month: 7, hour: 14, camera: "shoulder" })}`),
    "",
  );
  assert.equal(arrived("?guide=1&x=5&y=6&look=1&traced"), "?guide=1&traced=");
  assert.equal(arrived("?guide=1"), null);
});
