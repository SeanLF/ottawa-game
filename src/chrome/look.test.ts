import assert from "node:assert/strict";
import { test } from "node:test";
import type { LayerSpecification } from "maplibre-gl";
import { stages } from "./look.ts";

test("the map gets one kind of layer at a time and ends up in its own order", () => {
  const all = [["land", "background"], ["park", "fill"], ["edge", "line"], ["house", "fill"], ["road", "line"], ["name", "symbol"]].map(([id, type]) => ({ id, type }) as LayerSpecification);
  const made: string[] = [], steps = stages(all);
  for (const step of steps) {
    assert.equal(new Set(step.map(({ layer }) => layer.type)).size, 1);
    for (const { layer, before } of step) made.splice(before ? made.indexOf(before) : made.length, 0, layer.id);
  }
  assert.equal(steps.length, 4);
  assert.deepEqual(made, all.map((l) => l.id));
});
