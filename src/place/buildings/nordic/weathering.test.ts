import assert from "node:assert/strict";
import test from "node:test";
import { type Tint, weathered } from "./weathering.ts";

const light = ([r, g, b]: Tint) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
test("a pure red loses some of its strength and none of its lightness, a stone colour stays", () => {
  const red: Tint = [0.3, 0.045, 0.026],
    stone: Tint = [0.5, 0.45, 0.38];
  assert.ok(weathered(red)[0] < red[0] - 0.03 && weathered(red)[1] > red[1]);
  assert.ok(Math.abs(light(weathered(red)) - light(red)) < 1e-6);
  assert.deepEqual(
    weathered(stone).map((v) => v.toFixed(4)),
    stone.map((v) => v.toFixed(4)),
  );
});
