import assert from "node:assert/strict";
import { test } from "node:test";
import { Line3, Vector3 } from "three";
import { outlineOf } from "../../../base/contracts/arch.ts";
import tower from "./arch.test.json" with { type: "json" };
import { HALLS } from "./halls.ts";

const HEADS = ["flat", "round", "pointed"] as const;
const SHAPES = [
  { open: 0.72, high: 2.35, spring: 1.63 },
  { open: 1.25, high: 3.4, spring: 2.15 },
  { open: 1.75, high: 6.9, spring: 3.2 },
] as const;
test("every door outline is symmetric, starts at the floor, peaks at its height and stays inside its width", () => {
  for (const head of HEADS)
    for (const shape of SHAPES) {
      const spring = head === "round" ? Math.max(shape.spring, shape.high - shape.open) : shape.spring,
        points = outlineOf({ ...shape, head, spring }),
        top = Math.max(...points.map(([, y]) => y)),
        floor = Math.min(...points.map(([, y]) => y)),
        wide = Math.max(...points.map(([x]) => Math.abs(x)));
      assert.ok(
        points.some(([x, y]) => Math.abs(x + shape.open) < 1e-9 && Math.abs(y) < 1e-9),
        `${head} left floor`,
      );
      assert.ok(
        points.some(([x, y]) => Math.abs(x - shape.open) < 1e-9 && Math.abs(y) < 1e-9),
        `${head} right floor`,
      );
      assert.ok(Math.abs(floor) < 1e-9 && Math.abs(top - shape.high) < 1e-6, `${head} ${floor} ${top}`);
      assert.ok(wide <= shape.open + 1e-9, `${head} ${wide}`);
      for (const [x, y] of points)
        assert.ok(
          points.some(([a, b]) => Math.abs(a + x) < 1e-6 && Math.abs(b - y) < 1e-6),
          `${head} ${x} ${y}`,
        );
      if (head !== "flat")
        assert.ok(
          points.some(([x, y]) => Math.abs(Math.abs(x) - shape.open) < 1e-9 && Math.abs(y - spring) < 1e-9),
          `${head} spring`,
        );
    }
});
test("a door has a flat head unless it names another", () => {
  const flat = outlineOf({ open: 1, high: 2, head: "flat" }),
    plain = outlineOf({ open: 1, high: 2 });
  assert.deepEqual(plain, flat);
  assert.deepEqual(flat, [
    [-1, 0],
    [1, 0],
    [1, 2],
    [-1, 2],
  ]);
});
test("a round head is a semicircle when its spring is half its height below the apex", () => {
  const points = outlineOf({ open: 1, high: 2, head: "round", spring: 1 });
  for (const [x, y] of points.filter(([, h]) => h >= 1 - 1e-9))
    assert.ok(Math.abs(x * x + (y - 1) * (y - 1) - 1) < 1e-6, `${x} ${y}`);
});
test("a pointed head narrows above its spring and meets itself at the apex", () => {
  const shape = { open: 1.75, high: 6.9, spring: 3.2, head: "pointed" as const },
    points = outlineOf(shape),
    above = points.filter(([, y]) => y > shape.spring + 1e-6);
  assert.ok(above.length > 2);
  for (const [x, y] of above) assert.ok(Math.abs(x) < shape.open - 1e-6, `${x} ${y}`);
  assert.ok(points.some(([x, y]) => Math.abs(x) < 1e-9 && Math.abs(y - shape.high) < 1e-9));
});

test("the Centre Block outline follows the jambs and crown measured on the Peace Tower model", () => {
  const door = HALLS.find((h) => h.id === "centre")!.door,
    ring = outlineOf(door).map(([x, y]) => new Vector3(x, y, 0)),
    edges = ring.map((p, k) => new Line3(p, ring[(k + 1) % ring.length]));
  for (const [x, y] of [...tower.jamb, ...tower.arch]) {
    const point = new Vector3(x, y, 0);
    const distance = Math.min(...edges.map((e) => point.distanceTo(e.closestPointToPoint(point, true, new Vector3()))));
    assert.ok(distance <= tower.tolerance, `${tower.source} at ${x},${y} misses by ${distance} m`);
  }
});
