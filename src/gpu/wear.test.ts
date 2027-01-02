import assert from "node:assert/strict";
import { test } from "node:test";
import WEAR from "./wear.json" with { type: "json" };

test("dirt on a wall is darkest under its eaves and its sills, and the rest of the wall is calm", () => {
  const { stain, streak, grain, under } = WEAR;
  assert.ok(stain + grain < 0.4 && streak > stain * 2);
  assert.ok(under.sill < under.eave && under.eave < 2 && under.dark < 0.3);
});
