import assert from "node:assert/strict";
import test from "node:test";
import { porch } from "./shopfront-spot.ts";

const door = { x: 0, y: 0 },
  out = [0, 1] as const;
test("two cars stand along the street, near the door, beside it and not on one another", () => {
  const all = porch(door, out, 2, (_, y) => y > 1);
  assert.equal(all.length, 2);
  assert.ok(all.every((p) => Math.abs(Math.sin(p.face)) < 1e-9 && Math.abs(p.x) >= 2.4 && p.y <= 7));
  assert.ok(Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y) >= 6);
});
test("a car goes past a wall or a post to the first free place, and nowhere when there is none", () => {
  const [one] = porch(door, out, 1, (x, y) => y > 8 && Math.hypot(x - 3, y - 12) > 1);
  assert.ok(one && one.y - 1.2 > 8);
  assert.deepEqual(
    porch(door, out, 1, () => false),
    [],
  );
});
