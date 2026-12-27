import assert from "node:assert/strict";
import { test } from "node:test";
import { boxed, boxOf, type Triple } from "../games/zombies/gun.ts";
import { coaches } from "./sight.ts";

test("a bullet ends at a bus and not behind it, passes over its roof, and the bill knows the same bus again", () => {
  const bus = {
      model: "bus",
      tall: 3.2,
      x: 20,
      y: 0,
      z: 0,
      dx: 0,
      dy: 1,
      front: 2.6,
      rear: -9.6,
      wide: 2.55,
      v: 8,
      flush: true,
    },
    car = { x: 5, y: 40, z: 0, dx: 1, dy: 0, front: 2, rear: -2, wide: 2, v: 0 };
  const [one, ...more] = coaches([car, bus]),
    east: Triple = [1, 0, 0];
  assert.equal(more.length, 0);
  assert.equal(one, bus);
  const met = boxed([0, 0, 1.5], east, [boxOf(one)], 100);
  assert.ok(met && Math.abs(met.far - (20 - 2.55 / 2)) < 1e-9 && met.normal[0] === -1);
  assert.equal(boxed([0, 0, 3.6], east, [boxOf(one)], 100), null);
});
