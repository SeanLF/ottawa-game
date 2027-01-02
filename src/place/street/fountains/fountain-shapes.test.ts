import assert from "node:assert/strict";
import { test } from "node:test";
import told from "./fountain.json" with { type: "json" };
import { arc, fountainShapes, lobe } from "./fountain-shapes.ts";

test("the basin has four lobes and stays inside its solid circle", () => {
  for (let k = 0; k < 4; k += 1) {
    assert.ok(Math.abs(lobe((k * Math.PI) / 2) - 1) < 1e-9);
    assert.ok(lobe((k * Math.PI) / 2 + Math.PI / 4) < 0.85);
  }
});

test("a jet leaves the upper bowl and lands in the water inside the narrowest wall", () => {
  assert.deepEqual(arc(0), told.jets.from);
  const [out, up] = arc(1);
  assert.ok(Math.abs(out - told.jets.to) < 1e-9 && Math.abs(up - told.low.water) < 1e-9);
  assert.ok(told.jets.to + told.jets.mist < told.low.wide * (1 - told.lobe.deep));
});

test("water and falls are two groups, so each takes its own material", () => {
  const { near, far } = fountainShapes().get("fountain_water") as NonNullable<
    ReturnType<ReturnType<typeof fountainShapes>["get"]>
  >;
  for (const shape of [near, far]) assert.equal(shape.groups.length, 2);
  assert.ok(far.getAttribute("position").count < near.getAttribute("position").count);
});
