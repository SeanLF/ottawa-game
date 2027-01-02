import assert from "node:assert/strict";
import { test } from "node:test";
import { quarters, slimmed, slimReady } from "./mesh-simplify.ts";

await slimReady;
const SIDE = 16,
  X = 1280,
  Y = -2560,
  AWAY = 10000;
const walk = (high: (x: number, y: number) => number) => {
  const n = SIDE + 1,
    spots = Array.from({ length: n * n }, (_, k) => [k % n, Math.floor(k / n)]),
    index = Array.from({ length: SIDE * SIDE }, (_, k) => {
      const o = Math.floor(k / SIDE) * n + (k % SIDE);
      return [o, o + 1, o + n, o + 1, o + n + 1, o + n];
    }).flat();
  return {
    index,
    positions: Float32Array.from(spots.flatMap(([x, y]) => [X + x, high(x, y), -(Y + y)])),
    uvs: Float32Array.from(spots.flatMap(([x, y]) => [x + AWAY, y + AWAY])),
  };
};
const rim = (positions: Float32Array): number =>
  Array.from({ length: positions.length / 3 }, (_, k) => [positions[k * 3] - X, -positions[k * 3 + 2] - Y]).filter(
    ([x, y]) => x === 0 || y === 0 || x === SIDE || y === SIDE,
  ).length;

test("a flat walk keeps its rim, where the next block meets it, and loses what lies between", () => {
  const all = walk(() => 70),
    few = slimmed(all, [X, Y, SIDE]);
  assert.equal(rim(few.positions), 4 * SIDE);
  assert.ok(few.index.length < all.index.length / 3, `${few.index.length / 3} triangles`);
  for (let k = 0; k < few.positions.length / 3; k += 1)
    assert.equal(few.positions[k * 3] - X, few.uvs[k * 2] - AWAY, "the pattern stays where it lay");
});
test("a ramp of a hand's height is not flattened", () => {
  const ramp = (x: number): number => 70 + 0.12 * Math.min(1, Math.max(0, (x - 6) / 2)),
    { positions } = slimmed(walk(ramp), [X, Y, SIDE]),
    at = Array.from({ length: positions.length / 3 }, (_, k) => positions[k * 3] - X).filter((x) => x === 6 || x === 8);
  assert.ok(at.length > 4);
});
test("a block comes in four parts that together are the whole, each only as wide as its quarter", () => {
  const all = slimmed(
      walk((x, y) => 70 + 0.3 * Math.sin(x) * Math.cos(y)),
      [X, Y, SIDE],
    ),
    parts = quarters(all, [X, Y, SIDE]);
  assert.equal(parts.length, 4);
  assert.equal(
    parts.reduce((sum, { index }) => sum + index.length, 0),
    all.index.length,
  );
  for (const { positions } of parts) {
    const at = Array.from({ length: positions.length / 3 }, (_, k) => positions[k * 3]);
    assert.ok(Math.max(...at) - Math.min(...at) < SIDE * 0.75);
  }
});
