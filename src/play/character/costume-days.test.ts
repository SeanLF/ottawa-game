import assert from "node:assert/strict";
import { test } from "node:test";
import { feasts } from "./costume-days.ts";

test("on 1 July he is dressed for it even when he came as a hockey player", () => {
  const d = feasts();
  assert.equal(d(false, "hockey"), false);
  assert.equal(d(true, "hockey"), true);
  assert.equal(d(true, "hockey"), true);
});
test("what he picks that day stays on, also when he goes back to what he came in", () => {
  const d = feasts();
  d(false, "none");
  d(true, "none");
  assert.equal(d(true, "guard"), false);
  assert.equal(d(true, "none"), false);
});
test("the next time the day comes round he is dressed for it again", () => {
  const d = feasts();
  d(true, "none");
  d(true, "guard");
  d(false, "guard");
  assert.equal(d(true, "guard"), true);
});
test("a game that opens on the day itself dresses him too", () => {
  assert.equal(feasts()(true, "major"), true);
});
