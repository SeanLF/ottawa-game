import assert from "node:assert/strict";
import { test } from "node:test";
import { ExtrudeGeometry, Path, Shape, Vector2, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import sizes from "./doors.json" with { type: "json" };
import { hinged, leafOf, panels, pullOf } from "./leaf.ts";
import { outlineOf } from "./outline.ts";
import type { Point } from "./plan.ts";

const SIZES = [
  [0.72, 2.12],
  [1.14, 3],
  [2.09, 6.1],
] as const;
const DOORS = [
  { open: 1.75, high: 6.9, head: "pointed" as const, spring: 3.2 },
  { open: 1.25, high: 3.4, head: "round" as const, spring: 2.15 },
  { open: 1.14, high: 3, head: "flat" as const },
] as const;
test("the panels of a door stay on the leaf, apart from each other, at every size in the city", () => {
  for (const [wide, high] of SIZES) {
    const all = panels(wide, high);
    for (const { x, y, w, h } of all)
      assert.ok(x > 0 && y > 0 && w > 0.1 && h > 0.1 && x + w < wide && y + h < high, `${wide} ${high}`);
    for (const [k, a] of all.entries())
      for (const b of all.slice(k + 1))
        assert.ok(a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y);
  }
});
test("a leaf fills its size, turns to the other side of the doorway, and its handle is at the free edge", () => {
  for (const [wide, high] of SIZES) {
    const size = new Vector3(),
      flat = outlineOf({ open: wide, high, head: "flat" }),
      left = leafOf(flat, wide),
      right = hinged(leafOf(flat, wide), 1),
      pull = pullOf(wide, high);
    for (const g of [left, right, pull]) g.computeBoundingBox();
    left.boundingBox!.getSize(size);
    assert.ok(Math.abs(size.x - wide) < 0.01 && Math.abs(size.y - high) < 0.01, `${size.x} ${size.y}`);
    assert.ok(right.boundingBox!.max.x < 0.01 && right.boundingBox!.min.x < 0.01 - wide + 0.02);
    assert.ok(pull.boundingBox!.min.x > wide * 0.7 && pull.boundingBox!.max.y < high);
  }
});
const inside = (ring: readonly Point[], x: number, y: number): boolean => {
  let odd = false;
  for (let k = 0, j = ring.length - 1; k < ring.length; j = k, k += 1) {
    const [ax, ay] = ring[j],
      [bx, by] = ring[k];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
  }
  return odd;
};
const away = (ring: readonly Point[], x: number, y: number): number => {
  let far = Infinity;
  for (let k = 0; k < ring.length; k += 1) {
    const [ax, ay] = ring[k],
      [bx, by] = ring[(k + 1) % ring.length],
      dx = bx - ax,
      dy = by - ay,
      u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    far = Math.min(far, Math.hypot(ax + dx * u - x, ay + dy * u - y));
  }
  return far;
};
const areaOf = (ring: readonly Point[]): number =>
  Math.abs(
    ring.reduce((sum, [x, y], k) => {
      const [a, b] = ring[(k + 1) % ring.length];
      return sum + x * b - a * y;
    }, 0),
  ) / 2;
const capsArea = (geometry: ReturnType<typeof leafOf>): number => {
  const at = geometry.attributes.position,
    index = geometry.index?.array,
    count = index ? index.length : at.count;
  let area = 0;
  for (let k = 0; k < count; k += 3) {
    const a = index ? index[k] : k,
      b = index ? index[k + 1] : k + 1,
      c = index ? index[k + 2] : k + 2,
      ax = at.getX(a),
      ay = at.getY(a),
      az = at.getZ(a),
      ux = at.getX(b) - ax,
      uy = at.getY(b) - ay,
      uz = at.getZ(b) - az,
      vx = at.getX(c) - ax,
      vy = at.getY(c) - ay,
      vz = at.getZ(c) - az,
      nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx,
      len = Math.hypot(nx, ny, nz);
    if (len > 1e-9 && Math.abs(nz) / len > 0.999) area += Math.abs(nz) / 2;
  }
  return area / 2;
};
test("both closed leaves lie inside their outline and cover it", () => {
  for (const door of DOORS) {
    const outline = outlineOf(door),
      wide = door.open - 0.01,
      leaf = leafOf(outline, wide),
      at = leaf.attributes.position;
    for (let k = 0; k < at.count; k += 1) {
      const [x, y] = [at.getX(k), at.getY(k)];
      for (const side of [-1, 1]) {
        const [gx, gy] = [side * door.open - side * x, y];
        assert.ok(inside(outline, gx, gy) || away(outline, gx, gy) <= 0.01, `${door.head} ${gx} ${gy}`);
      }
    }
    const cover = 2 * capsArea(leaf),
      whole = areaOf(outline);
    assert.ok(cover >= whole * 0.97 - 1e-4, `${door.head}: ${cover} of ${whole}`);
  }
});
const flatLeaf = (wide: number, high: number) => {
  const { thick, gap, slope, stile, rail, foot, lock, top, most, double } = sizes.leaf;
  void stile;
  void rail;
  void foot;
  void lock;
  void top;
  void most;
  void double;
  const rect = <T extends Path>(path: T, { x, y, w, h }: { x: number; y: number; w: number; h: number }): T => {
    path.moveTo(x, y);
    path.lineTo(x + w, y);
    path.lineTo(x + w, y + h);
    path.lineTo(x, y + h);
    path.closePath();
    return path;
  };
  const slab = (shape: Shape, t: number, bevel: number, rise: number): ExtrudeGeometry =>
    new ExtrudeGeometry(shape, {
      depth: t - 2 * rise,
      bevelEnabled: true,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelThickness: rise,
      bevelSegments: 2,
      steps: 1,
    }).translate(0, 0, rise - t / 2);
  const fields = panels(wide, high),
    frame = rect(new Shape(), { x: 0, y: 0, w: wide, h: high });
  frame.holes = fields.map((p) => rect(new Path(), p));
  return mergeGeometries([
    slab(frame, thick, 0.008, 0.008),
    ...fields.flatMap((p) => {
      const inner = { x: p.x + gap, y: p.y + gap, w: p.w - 2 * gap, h: p.h - 2 * gap };
      return [
        slab(
          rect(new Shape(), { x: p.x - 0.02, y: p.y - 0.02, w: p.w + 0.04, h: p.h + 0.04 }),
          thick * 0.35,
          0.001,
          0.001,
        ),
        slab(rect(new Shape(), inner), thick * 0.86, slope, thick * 0.24),
      ];
    }),
  ]);
};
test("a flat leaf is the geometry it always was", () => {
  for (const [wide, high] of SIZES) {
    const now = leafOf(outlineOf({ open: wide, high, head: "flat" }), wide),
      was = flatLeaf(wide, high),
      a = now.attributes.position,
      b = was.attributes.position;
    assert.equal(a.count, b.count, `${wide} ${high}`);
    for (let k = 0; k < a.count * 3; k += 1)
      assert.ok(Math.abs(a.array[k] - b.array[k]) < 1e-9, `${wide} ${high} ${k}`);
  }
});
void Vector2;
