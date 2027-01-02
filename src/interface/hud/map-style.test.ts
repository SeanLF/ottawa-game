import assert from "node:assert/strict";
import { test } from "node:test";
import type { LayerSpecification } from "maplibre-gl";
import { looks, stages } from "./map-style.ts";

test("the map gets one kind of layer at a time and ends up in its own order", () => {
  const all = [
    ["land", "background"],
    ["park", "fill"],
    ["edge", "line"],
    ["house", "fill"],
    ["road", "line"],
    ["name", "symbol"],
  ].map(([id, type]) => ({ id, type }) as LayerSpecification);
  const made: string[] = [],
    steps = stages(all);
  for (const step of steps) {
    assert.equal(new Set(step.map(({ layer }) => layer.type)).size, 1);
    for (const { layer, before } of step) made.splice(before ? made.indexOf(before) : made.length, 0, layer.id);
  }
  assert.equal(steps.length, 4);
  assert.deepEqual(
    made,
    all.map((l) => l.id),
  );
});

const light = (code: string): number => {
  const [r, g, b] = [1, 3, 5].map((k) => {
    const c = Number.parseInt(code.slice(k, k + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const against = (a: string, b: string): number => {
  const [high, low] = [light(a), light(b)].sort((p, q) => q - p);
  return (high + 0.05) / (low + 0.05);
};
test("in the dark map houses, paths and streets stand out from the ground, and names can be read on all of it", () => {
  const n = looks.night;
  for (const ground of [n.land, n.park, n.wood]) {
    assert.ok(against(n.building, ground) >= 1.5, `houses ${ground}`);
    assert.ok(against(n.path, ground) >= 2, `paths ${ground}`);
    assert.ok(against(n.lane, ground) >= 2.2 && against(n.main, ground) >= 3, `streets ${ground}`);
  }
  assert.ok(against(n.water, n.land) >= 1.5 && against(n.water, n.park) >= 1.3);
  for (const under of [n.land, n.park, n.water, n.building, n.halo])
    assert.ok(against(n.place, under) >= 4.5 && against(n.text, under) >= 4.5, `names ${under}`);
});
