import assert from "node:assert/strict";
import test from "node:test";
import { layGrid } from "./paving-areas.ts";

test("the visitor stands at door level inside the forecourt while other ground stays unchanged", () => {
  const source = new Float32Array(65 * 65).fill(86),
    g = layGrid(source, 65, -384, 256, "today");
  assert.equal(g[64 * 65 + 37], 81);
  assert.equal(g[64 * 65 + 34], 86, "the lawn outside the walls keeps its height");
  const north = layGrid(source, 65, -384, 384, "today");
  for (let x = 0; x < 65; x++)
    assert.equal(g[64 * 65 + x], north[x], "neighbouring blocks share their boundary heights");
  assert.equal(g[0], 86);
  assert.equal(source[64 * 65 + 37], 86);
  assert.equal(layGrid(source, 65, 0, 0, "today"), source);
  assert.equal(layGrid(source, 65, 0, 0, "old"), source);
  assert.equal(layGrid(source, 65, -384, 256, "old")[64 * 65 + 37], 86, "the forecourt is not there in the old city");
  assert.equal(layGrid(source, 65, -384, 256, "solarpunk")[64 * 65 + 37], 86);
});
