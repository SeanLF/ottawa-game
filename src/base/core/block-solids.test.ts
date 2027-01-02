import assert from "node:assert/strict";
import { test } from "node:test";
import towers from "../../place/buildings/cyberpunk/bake-towers.json" with { type: "json" };
import { bridgesOf, type Piece, stackOf, type Tower } from "../../place/buildings/cyberpunk/tower-geometry.ts";
import { solidOf } from "./block-solids.ts";
import { clearOf, wallsNear } from "./body-collision.ts";

const all = towers as Tower[],
  stacks = all.map(stackOf),
  bridges = bridgesOf(all),
  solid = solidOf([...stacks.flat(), ...bridges]);
const spot = (p: Piece, u: number, v: number): [number, number] => [
  p.x + u * Math.cos(p.turn) - v * Math.sin(p.turn),
  p.y + u * Math.sin(p.turn) + v * Math.cos(p.turn),
];
test("a tower is solid wherever it is drawn, from its foot to its top, and nobody on the street is under a roof because of it", () => {
  for (const [k, t] of all.entries()) {
    for (const p of stacks[k])
      for (const part of [0.02, 0.5, 0.98]) assert.ok(solid.top(p.x, p.y, p.z + p.h * part) >= p.z + p.h, `${t}`);
    assert.equal(solid.top(t[0], t[1], t[6]), -Infinity, `${t}`);
  }
});
test("its walls push him out on the side he came from, at every storey, and leave him alone above the top", () => {
  for (const stack of stacks) {
    const [low] = stack,
      [x, y] = spot(low, low.w / 2 + 0.3, 0),
      out = spot(low, low.w / 2 + 0.7, 0),
      wall = [solidOf(stack).near(x, y)];
    if (low.cut || stack.some((p) => p !== low && p.z < low.z + low.h - 1)) continue;
    for (const part of [0.05, 0.5, 0.95]) {
      const [a, b] = clearOf(wall, x, y, low.z + low.h * part);
      assert.ok(Math.hypot(a - out[0], b - out[1]) < 0.35, `${low.x} ${low.y}`);
    }
    assert.equal(wallsNear(wall, x, y, 700).length, 0);
  }
});
test("under a bridge the air is free up to his head, on it he can stand", () => {
  for (const b of bridges) {
    const alone = solidOf([b]),
      most = alone.under(b.x, b.y, b.z - 20);
    assert.equal(alone.top(b.x, b.y, b.z - 20), -Infinity);
    assert.ok(most < b.z - 1.9 && most > b.z - 2.2, `${b.x} ${b.y}`);
    assert.equal(alone.top(b.x, b.y, most), -Infinity);
    assert.equal(alone.top(b.x, b.y, b.z + b.h), b.z + b.h);
  }
});
test("only somebody inside a tower is held by it, not one who stands on its roof or beside it", () => {
  for (const stack of stacks) {
    const [low] = stack,
      alone = solidOf(stack),
      high = Math.max(...stack.map((p) => p.z + p.h));
    assert.ok(alone.holds(low.x, low.y, low.z + low.h / 2));
    assert.ok(!alone.holds(low.x, low.y, high + 0.3));
    assert.ok(!alone.holds(...spot(low, low.w + 40, 0), low.z + low.h / 2));
  }
});
