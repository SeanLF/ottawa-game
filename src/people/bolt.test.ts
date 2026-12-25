import assert from "node:assert/strict";
import { test } from "node:test";
import { bolt, type Loose } from "./bolt.ts";

test("a horse that was hit runs far away, never through a wall, and stands still in the end", () => {
  const b: Loose = { kind: 0, x: 0, y: 0, z: 0, face: 2, bolts: { since: 0, way: 0 } }, open = (x: number, y: number): boolean => !(x > 20 && x < 24 && Math.abs(y) < 9);
  let t = 0, runs = 0;
  while (t < 14) { t += 1 / 60; if (bolt(b, t, 1 / 60, open)) runs = t; assert.ok(open(b.x, b.y), `in the wall at ${b.x}, ${b.y}`); }
  assert.ok(runs > 8 && runs < 10 && b.bolts === undefined);
  assert.ok(Math.hypot(b.x, b.y) > 45, `${Math.hypot(b.x, b.y)} m`);
});
