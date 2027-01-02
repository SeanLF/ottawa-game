import assert from "node:assert/strict";
import { test } from "node:test";
import { pool } from "../../play/player/water-lookup.ts";
import { dry, footfall, type Land } from "./walking-ground.ts";

const basin = (x0: number, y0: number, x1: number, y1: number, z: number) =>
    pool(
      [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ].flatMap(([x, y]) => [x, y, z, 0, 0, 0, 0, 0, 0]),
      [0, 1, 2, 0, 2, 3],
    ),
  over = (wet: ReturnType<typeof basin>, deck = (_x: number, _y: number): number | null => null) => ({
    deck,
    at: () => ({ wet }),
  });
test("nobody stands in a lock, but its gate walk and its walls are open", () => {
  const lock = over(basin(0, 0, 10, 40, 52), (_, y) => (y > 18 && y < 20 ? 54 : null));
  assert.equal(dry(lock, 5, 10), false);
  assert.equal(dry(lock, 5, 19), true);
  assert.equal(dry(lock, 11, 10), true);
});
test("a river bank ends at the water, and a bridge carries people across", () => {
  const river = over(basin(0, 0, 400, 30, 41), (x) => (x > 100 && x < 118 ? 55 : null));
  assert.deepEqual(
    [
      [50, 31],
      [50, 29],
      [109, 15],
    ].map(([x, y]) => dry(river, x, y)),
    [true, false, true],
  );
});
test("where no water is known, all ground is dry", () => {
  assert.equal(dry({ deck: () => null }, 1, 1), true);
  assert.equal(dry({ deck: () => null, at: () => undefined }, 1, 1), true);
});
const bed = (x: number): number => (x < 20 ? 57 : x < 26 ? 57 - (x - 20) * 1.2 : x < 80 ? 42 : 56),
  bridge = {
    height: bed,
    deck: (x: number) => (x >= 28 && x <= 85 ? 57.4 : null),
    at: (x: number) => ({ wet: () => (x >= 27 && x < 80 ? 42 : null) }),
  };
const cross = (from: number, to: number, start: number, land: Land): number[] => {
  const face = from < to ? 0 : Math.PI,
    out = [start];
  let z = start;
  for (let x = from; from < to ? x < to : x > to; x += Math.sign(to - from) * 0.02) {
    z += ((footfall(land, { x, y: 0, z, face }) ?? z) - z) * 0.16;
    out.push(z);
  }
  return out;
};
test("a walker crosses a bridge on its deck, although the ground dips in front of it", () => {
  for (const zs of [cross(5, 95, 57, bridge), cross(95, 5, 56, bridge)])
    assert.ok(Math.min(...zs) > 55, `sank to ${Math.min(...zs).toFixed(1)}`);
});
test("a walker on the bank passes under a bridge", () => {
  const bank = { ...bridge, height: () => 50, at: () => ({}) };
  assert.ok(Math.max(...cross(5, 95, 50, bank)) < 50.01);
});
test("a real slope and a cliff are walked down", () => {
  const slope = { height: (x: number) => 60 - Math.max(0, x - 10) * 0.5, deck: () => null };
  assert.ok(Math.abs((cross(0, 40, 60, slope).at(-1) ?? 0) - 45) < 0.3);
  assert.ok(
    Math.abs((cross(0, 40, 60, { height: (x: number) => (x < 20 ? 60 : 52), deck: () => null }).at(-1) ?? 0) - 52) <
      0.1,
  );
});
