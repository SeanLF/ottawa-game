import assert from "node:assert/strict";
import { test } from "node:test";
import { silent } from "./audio-context.ts";

test("a browser that a test drives makes no sound, a player's does", () => {
  assert.equal(silent("", true), true);
  assert.equal(silent("", false), false);
  assert.equal(silent("?still", false), true);
});
