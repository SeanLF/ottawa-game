import assert from "node:assert/strict";
import { test } from "node:test";
import { FLOOR, floorLayers, floorLooks, toneOf, widthAt } from "./floorlook.ts";

test("a width grows between its stops and stays outside them", () => {
  const even = {
    base: 1,
    stops: [
      [16, 2],
      [19, 5],
    ] as const,
  };
  assert.deepEqual(
    [10, 16, 17, 19, 22].map((z) => widthAt(even, z)),
    [2, 2, 3, 5, 5],
  );
  const doubles = {
    base: 2,
    stops: [
      [15, 1],
      [21, 64],
    ] as const,
  };
  assert.ok(Math.abs(widthAt(doubles, 18) - 8) < 1e-9);
});
test("both maps colour a floor plan from the same rows", () => {
  for (const look of ["today", "night", "dream", "old", "old night"] as const) {
    const layers = floorLayers(look);
    assert.deepEqual(
      layers.map(({ id }) => id),
      FLOOR.map(({ id }) => id),
    );
    const room = JSON.stringify(layers.find(({ id }) => id === "floor-room"));
    for (const group of ["food", "clothes", "toilets"]) assert.ok(room.includes(floorLooks[look][toneOf(group)]));
  }
  assert.equal(toneOf("nobody"), "rest");
});
