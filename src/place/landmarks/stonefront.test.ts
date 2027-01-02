import assert from "node:assert/strict";
import test from "node:test";
import buildings from "./buildings.json" with { type: "json" };
import { floorsOf, frontage, merged, type Front } from "./stonefront.ts";

const fronts = buildings.flatMap((b) => ("front" in b ? [{ name: b.name, front: b.front as Front }] : []));
const wall = (from: number, to: number, top = 24) => ({
  a: [from, 0, top],
  b: [to, 0, top],
  down: [-4, -4],
  n: [0, -1],
});

test("every window of every wall stands on a floor of its building", () => {
  assert.ok(fronts.length);
  for (const { name, front } of fronts)
    for (const long of [1.5, 3.9, 9, 33.6]) {
      const floors = floorsOf(front, -4, 25);
      assert.ok(floors.length >= 4, name);
      for (const h of frontage(front, long, -4, 25).holes) {
        assert.ok(
          floors.some((f) => Math.abs(f - h.z0) < 1e-9),
          `${name}: a sill between floors at ${h.z0}`,
        );
        assert.ok(h.z1 < 25, name);
      }
    }
});

test("no window comes nearer to a corner than the stone of the corner", () => {
  for (const { name, front } of fronts)
    for (let long = 0.5; long < 50; long += 0.7)
      for (const h of frontage(front, long, -4, 25).holes)
        assert.ok(h.u0 >= front.corner - 1e-9 && h.u1 <= long - front.corner + 1e-9, `${name}: ${long} m`);
});

test("a door has no window in it", () => {
  const front = fronts[0].front,
    holes = frontage(front, 20, -4, 25, [{ u0: 8, u1: 12, z1: 9 }]).holes;
  assert.ok(holes.length);
  for (const h of holes) assert.ok(h.u1 <= 8 || h.u0 >= 12 || h.z0 >= 9);
});

test("pieces of one straight wall are one wall, and a lower one stays apart", () => {
  const all = merged([wall(3, 7), wall(0, 3), wall(7, 12, 20)]);
  assert.deepEqual(
    all.map((w) => [w.a[0], w.b[0]]),
    [
      [0, 7],
      [7, 12],
    ],
  );
});
