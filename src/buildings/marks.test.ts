import assert from "node:assert/strict";
import { test } from "node:test";
import { levelsOf } from "./marks.ts";

test("a landmark has the levels it names, and one of a flock has no far model of its own", () => {
  assert.deepEqual(levelsOf({ mid: true }), ["close", "near", "mid", "far"]);
  assert.deepEqual(levelsOf({ levels: ["near", "far"] }), ["near", "far"]);
  assert.deepEqual(levelsOf({ levels: ["near", "far"], flock: "house" }), ["near"]);
});
