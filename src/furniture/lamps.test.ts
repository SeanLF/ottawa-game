import assert from "node:assert/strict";
import { test } from "node:test";
import { Scene } from "three";
import { fade, lampOf, lamps, type Lit, nearest } from "./lamps.ts";

const lit = (far: number, power = 0.9, reach = 8): Lit => {
  const places = new Float32Array(16);
  places[0] = places[5] = places[10] = reach * 2;
  places.set([far, 60, -5], 12);
  return { places, tones: Float32Array.of(1, 0.8, 0.5, power), k: 0, far };
};
test("the nearest lamps burn, and a broken one does not", () => {
  const all = [lit(30), lit(5), lit(10, 0), lit(900)];
  assert.deepEqual(
    nearest(all, 2).map((l) => l.far),
    [5, 30],
  );
});
test("a street lamp hangs a few metres over its spot and reaches further than its spot is wide", () => {
  const { at, reach } = lampOf(lit(5));
  assert.ok(at[1] > 63 && at[1] < 65);
  assert.ok(reach > 8);
});
test("by day no lamp burns, at night those that stand near do", () => {
  const { lights, place, glow } = lamps(new Scene());
  place([lit(5), lit(9)]);
  glow(0, 0, 0);
  assert.equal(lights.filter((l) => l.visible).length, 0);
  glow(1, 0, 0);
  assert.equal(lights.filter((l) => l.visible && l.intensity > 0).length, 2);
});
test("walking towards a lamp lights it little by little, never at once", () => {
  const seen = Array.from({ length: 261 }, (_, k) => fade(260 - k, 260));
  assert.equal(seen[0], 0);
  assert.equal(seen.at(-1), 1);
  seen.slice(1).forEach((now, k) => assert.ok(now >= seen[k] && now - seen[k] < 0.03));
});
