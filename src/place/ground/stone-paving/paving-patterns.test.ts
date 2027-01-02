import assert from "node:assert/strict";
import { test } from "node:test";
import kinds from "./kinds.json" with { type: "json" };
import lengths from "./lengths.json" with { type: "json" };
import data from "./paving-patterns.json" with { type: "json" };
import { kindOf, MOST, patternsIn, shape, within, zonesIn } from "./paving-patterns.ts";

const REAL = {
  setts: [0.1, 0.2],
  cobbles: [0.1, 0.2],
  fans: [0.07, 0.12],
  herringbone: [0.1, 0.24],
  basket: [0.1, 0.24],
  flags: [0.35, 0.7],
  deck: [0.8, 4],
};
const CELL = 128,
  blockAt = (x: number, y: number) => zonesIn(Math.floor(x / CELL) * CELL, Math.floor(y / CELL) * CELL, 65, 2);
const lies = (x: number, y: number) => {
  const { over, side } = blockAt(x, y),
    k = Math.round((((y % CELL) + CELL) % CELL) / 2) * 65 + Math.round((((x % CELL) + CELL) % CELL) / 2);
  return kinds[over.findLast((_, q) => side[k * MOST + q] > 0) ?? kindOf(data.base)].name;
};

test("the zones are what the page expects, and every pattern is in use somewhere", () => {
  const { zones, base } = shape.parse(data),
    used = new Set([base, "deck", ...zones.map((z) => z.pattern)]);
  assert.deepEqual(
    kinds.map((k) => k.name).filter((name) => !used.has(name)),
    [],
  );
});
test("each district has its own paving", () => {
  for (const [name, x, y, pattern] of [
    ["York Street", 413, 886, "cobbles"],
    ["Sparks Street", -100, 214, "setts"],
    ["Bank of Canada Plaza", -410, 81, "fans"],
    ["Laurier Avenue East", 1351, 659, "basket"],
    ["Fifth Avenue", 570, -2188, "herringbone"],
  ] as const)
    assert.equal(lies(x, y), pattern, name);
});
test("no block needs more patterns than the shader can hold", () => {
  for (let i = -30; i < 30; i += 1)
    for (let j = -30; j < 30; j += 1) assert.ok(patternsIn(i * CELL, j * CELL, CELL).length <= MOST, `block ${i} ${j}`);
});
test("a usual stone is as long as a real one, two setts to a shoe", () => {
  for (const [name, [usual]] of Object.entries(lengths)) {
    const [least, most] = REAL[name as keyof typeof REAL];
    assert.ok(usual >= least && usual <= most, `${name}: ${usual} m`);
  }
});
test("the distance to an edge is measured in metres and positive inside", () => {
  const box = [
    [0, 0],
    [10, 0],
    [10, 6],
    [0, 6],
  ] as [number, number][];
  assert.equal(within(box, 5, 2), 2);
  assert.equal(within(box, 5, 9), -3);
});
