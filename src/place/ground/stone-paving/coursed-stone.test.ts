import assert from "node:assert/strict";
import { test } from "node:test";
import { fileOf } from "./coursed-stone.ts";

test("a redrawn building takes its new file at every distance", () => {
  for (const [level, end] of [
    ["close", "close"],
    ["near", "near"],
    ["mid", "2-mid"],
    ["far", "far"],
  ])
    assert.equal(fileOf("west-block", level), `west-block-walled-1-${end}`);
});

test("the two finished roofs use versioned files at all existing distances", () => {
  for (const building of ["chateau-laurier", "east-block"]) {
    for (const [level, suffix] of [
      ["close", "close"],
      ["near", "near"],
      ["mid", "2-mid"],
      ["far", "far"],
    ]) {
      assert.equal(fileOf(building, level), `${building}-roofed-1-${suffix}`);
    }
  }
});
