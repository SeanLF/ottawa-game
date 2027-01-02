import assert from "node:assert/strict";
import { test } from "node:test";
import { pick } from "./handmade-props.ts";

test("a level picks its own value, and a level left out stays missing", () => {
  assert.equal(pick("close", 1, 2, 3), 1);
  assert.equal(pick("near", 1, 2, 3), 2);
  assert.equal(pick("far", 1, 2, 3), 3);
  assert.equal(pick("far", 1, 2), undefined);
});
