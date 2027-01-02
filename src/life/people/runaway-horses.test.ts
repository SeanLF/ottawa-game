import assert from "node:assert/strict";
import { test } from "node:test";
import { bolt, grazes, type Loose } from "./runaway-horses.ts";

test("a horse that was hit runs far away, never through a wall, and stands still in the end", () => {
  const b: Loose = { kind: 0, x: 0, y: 0, z: 0, face: 2, bolts: { since: 0, way: 0 } },
    open = (x: number, y: number): boolean => !(x > 20 && x < 24 && Math.abs(y) < 9);
  let t = 0,
    runs = 0;
  while (t < 14) {
    t += 1 / 60;
    if (bolt(b, t, 1 / 60, open)) runs = t;
    assert.ok(open(b.x, b.y), `in the wall at ${b.x}, ${b.y}`);
  }
  assert.ok(runs > 8 && runs < 10 && b.bolts === undefined);
  assert.ok(Math.hypot(b.x, b.y) > 45, `${Math.hypot(b.x, b.y)} m`);
});
test("the horse that he left grazes about, never far away, and one that nobody left does not", () => {
  let k = 0;
  const luck = () => [0.1, 0.8, 0.4, 0.95, 0.6][k++ % 5],
    b: Loose = { kind: 0, x: 5, y: 5, z: 0, face: 0, home: { x: 5, y: 5 } },
    free = { kind: 0, x: 0, y: 0, z: 0, face: 0 };
  let walked = 0,
    stood = 0,
    far = 0;
  for (let t = 0; t < 300; t += 0.05) {
    if (grazes(b, t, 0.05, () => true, luck)) walked += 1;
    else stood += 1;
    far = Math.max(far, Math.hypot(b.x - 5, b.y - 5));
  }
  assert.ok(walked > 100 && stood > walked * 2, `${walked} ${stood}`);
  assert.ok(far > 1 && far <= 4.6, String(far));
  assert.equal(
    grazes(free, 1, 0.05, () => true, luck),
    false,
  );
});
