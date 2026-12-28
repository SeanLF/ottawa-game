import assert from "node:assert/strict";
import { test } from "node:test";
import { fileOf } from "./coursed.ts";

test("a redrawn building takes its new file at every distance", () => {
  for (const [level, end] of [
    ["close", "close"],
    ["near", "near"],
    ["mid", "2-mid"],
    ["far", "far"],
  ])
    assert.equal(fileOf("west-block", level), `west-block-walled-1-${end}`);
});

test("a coursed building keeps its plain far file", () => {
  assert.equal(fileOf("east-block", "far"), "east-block-far");
  assert.equal(fileOf("east-block", "near"), "east-block-coursed-1-near");
});
