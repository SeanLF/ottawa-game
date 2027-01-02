import assert from "node:assert/strict";
import { test } from "node:test";
import { plan } from "./paving.ts";

const ring = [
  [-10, -10],
  [10, -10],
  [10, 10],
  [-10, 10],
];
const rows = [{ district: "all", surface: "road", pattern: "fans" as const }];

test("a plan says which ground its paving follows, today's roads by default", () => {
  assert.equal(plan.parse({ districts: { all: ring }, rows }).ground, "roads");
  assert.equal(plan.parse({ districts: { all: ring }, rows, ground: "mask" }).ground, "mask");
  assert.throws(() => plan.parse({ districts: { all: ring }, rows, ground: "elsewhere" }));
});
