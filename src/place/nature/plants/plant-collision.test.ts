import assert from "node:assert/strict";
import { test } from "node:test";
import { bulks } from "./plant-collision.ts";

const plot = (...rows: number[][]) => ({ rows: new Float32Array(rows.flat()), count: rows.length });

test("a hedge is a row of circles along its line, a bush is one", () => {
  const hedge = bulks(plot([10, 20, 60, 1.2, 4, 192, 6 + 0.8 / 8, 0]), false);
  assert.equal(hedge.length, 5);
  for (const b of hedge) assert.ok(Math.abs(b.x - 10) < 1e-3, "the line runs north");
  assert.ok(Math.abs(hedge[0].y - hedge[4].y) > 3);
  assert.equal(bulks(plot([0, 0, 60, 1.5, 1.6, 0, 2.2, 0]), false).length, 1);
});
test("ground cover, climbers and the other look's plants are in nobody's way", () => {
  assert.equal(bulks(plot([0, 0, 60, 0.3, 1, 0, 10.1, 0], [0, 0, 60, 4, 4, 0, 11.1, 0]), false).length, 0);
  const dreamt = plot([0, 0, 60, 1.5, 1.6, 0, 16.2, 0]);
  assert.equal(bulks(dreamt, false).length, 0);
  assert.equal(bulks(dreamt, true).length, 1);
});
