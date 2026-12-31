import assert from "node:assert/strict";
import test from "node:test";
import { Mesh, MeshBasicMaterial, Vector3 } from "three";
import { doorsOf, placed, planOf, type Blueprint } from "./blueprint.ts";
import { HALLS } from "./halls.ts";
import { hingeOf, turnOf } from "./hinge.ts";
import { lanes, outOf, sideOf, type Lane } from "./lanes.ts";
import { outlineOf } from "./outline.ts";
import type { Point } from "./plan.ts";
import { opening } from "./side.ts";

const MILLIMETRE = 0.001,
  SEAM = 0.011,
  glass = new MeshBasicMaterial();
const outside = (ring: Point[]) => {
  const lines = ring.map(([x, y], k) => {
    const [a, b] = ring[(k + 1) % ring.length],
      length = Math.hypot(a - x, b - y);
    return { x, y, u: (b - y) / length, v: (x - a) / length };
  });
  return (x: number, y: number) => {
    let over = 0;
    for (const e of lines) over = Math.max(over, (x - e.x) * e.u + (y - e.y) * e.v);
    return over;
  };
};
const measure = (h: Blueprint, l: Lane, k: number) => {
  const { door, high } = l,
    d = doorsOf(h)[k],
    face = opening(l, 0),
    made = d.leaves ?? h.door.leaves,
    solid = made === "wood" || made === "bronze",
    [x, y] = placed(h).page(d.at),
    front = outOf(door, x, y),
    frame = h.door.case,
    ring = outlineOf(d),
    over = outside(ring),
    errors = {
      face: Math.hypot(face.at[0] - x, face.at[1] - y),
      hinge: 0,
      depth: 0,
      outline: 0,
      wall: 0,
      frame: 0,
      gap: 0,
    };
  for (const side of [-1, 1]) {
    const hinge = hingeOf(door, high, made, side, { body: [1, 1, 1], wood: glass, glass }),
      pivot = outOf(door, hinge.position.x, -hinge.position.z),
      along = sideOf(door, hinge.position.x, -hinge.position.z),
      points: Vector3[] = [];
    errors.hinge = Math.max(errors.hinge, Math.abs(along - side * d.open), Math.abs(pivot - front));
    hinge.traverse((m) => {
      if (!(m instanceof Mesh)) return;
      m.updateMatrix();
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const v = new Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrix);
        points.push(v);
        const depth = pivot - v.z;
        errors.depth = Math.max(errors.depth, depth - front, -depth);
        errors.outline = Math.max(errors.outline, over(along + v.x, v.y));
      }
    });
    assert.ok(points.length);
    for (const [u, v] of ring) {
      if (u * side < 0) continue;
      let gap = Infinity;
      for (const p of points) gap = Math.min(gap, Math.hypot(along + p.x - u, p.y - v));
      errors.gap = Math.max(errors.gap, gap - SEAM);
    }
    let reach = 0;
    for (const p of points) reach = Math.max(reach, -side * p.x);
    errors.gap = Math.max(errors.gap, d.open - reach - SEAM);
    const steps = made === "revolving" ? 0 : 180;
    for (let n = 0; n <= steps; n++) {
      const a = turnOf(solid, side, n / (steps || 1)),
        c = Math.cos(a),
        s = Math.sin(a);
      for (const p of points) {
        const u = along + p.x * c + p.z * s,
          depth = pivot + p.x * s - p.z * c;
        if (depth <= front && depth >= 0) errors.wall = Math.max(errors.wall, over(u, p.y));
        if (frame && depth <= front + 0.08 && depth >= front + 0.08 - frame.deep)
          errors.frame = Math.max(errors.frame, Math.abs(u) - d.open);
      }
    }
  }
  return Object.entries(errors)
    .filter(([, e]) => !(e <= MILLIMETRE))
    .map(([name, e]) => name + " " + (e * 1000).toFixed(1) + " mm");
};
test("both leaves fit every hall opening and clear the wall and frame through the swing", () => {
  const failures: string[] = [];
  for (const h of HALLS) {
    const all = lanes(planOf(h)).all;
    assert.equal(all.length, 1 + h.gates.length);
    all.forEach((l, k) => {
      const errors = measure(h, l, k);
      if (errors.length) failures.push([h.id, k, l.door.to, ...errors].join(" "));
    });
  }
  assert.deepEqual(failures, []);
});
test("Centre Block has a pointed entrance", () =>
  assert.equal(HALLS.find((h) => h.id === "centre")?.door.head, "pointed"));
