import assert from "node:assert/strict";
import { test } from "node:test";
import { register } from "../register.ts";
import { field } from "./field.ts";
import { hidden, lair, sees } from "./lair.ts";

/** A street 16 m wide along x with houses on both sides, and an alley 4 m wide every 30 m. */
const street = (x: number, y: number): boolean => Math.abs(y) < 8 || ((x % 30) + 30) % 30 < 4,
  eye = { x: 15, y: 0, look: 0 };
const dice = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
test("the way to him leads round the corner of an alley, never through a house", () => {
  const map = field(street, eye.x, eye.y);
  let x = 2,
    y = 25,
    steps = 0;
  while (Math.hypot(x - eye.x, y - eye.y) > 2 && steps < 400) {
    const way = map.way(x, y) ?? Math.atan2(eye.y - y, eye.x - x);
    x += Math.cos(way) * 0.25;
    y += Math.sin(way) * 0.25;
    assert.ok(street(x, y), `${x} ${y}`);
    steps += 1;
  }
  assert.ok(steps < 400);
  assert.ok(map.far(2, 25) > Math.hypot(13, 25) && map.far(15, 12) === Infinity);
});
test("nobody turns up before his eyes, and they come from all sides", () => {
  const map = field(street, eye.x, eye.y),
    lot = dice(5),
    { near, far } = register.zombies.numbers,
    ways: number[] = [];
  for (let k = 0; k < 40; k += 1) {
    const at = lair(map, eye, [], [near, far], ways.slice(-3), lot) ?? assert.fail();
    assert.ok(!sees(map, eye, at.x, at.y));
    ways.push(Math.atan2(at.y - eye.y, at.x - eye.x));
  }
  const sides = new Set(ways.map((w) => Math.floor(((w + Math.PI) / (Math.PI * 2)) * 4) % 4));
  assert.ok(sides.size >= 3, [...sides].join(" "));
});
test("a fence hides nobody, a house does", () => {
  const fence = { open: (x: number) => Math.floor(x) !== 5 },
    house = { open: (x: number) => x < 5 || x > 12 };
  assert.equal(hidden(fence, { x: 0, y: 0, look: 0 }, 20, 0), false);
  assert.equal(hidden(house, { x: 0, y: 0, look: 0 }, 20, 0), true);
});
test("the longer field follows a street around a building more than 120 metres away", () => {
  const open = (x: number, y: number): boolean => Math.abs(y) < 5 || (x > 116 && x < 128);
  const map = field(open, 0, 0, 240, 2, 440);
  assert.ok(map.far(122, 18) > 120);
  assert.equal(map.way(80, 18), null);
  const way = map.way(122, 18) ?? assert.fail();
  assert.ok(Math.sin(way) < -0.9);
});
