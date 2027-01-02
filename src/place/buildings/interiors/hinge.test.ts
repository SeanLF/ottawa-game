import assert from "node:assert/strict";
import test from "node:test";
import { Mesh, MeshBasicMaterial, Vector3 } from "three";
import { outlineOf } from "../../../base/contracts/arch.ts";
import { arches, carve, fill, places, sizes } from "../../../base/contracts/cuts.ts";
import { type Blueprint, doorsOf, placed, planOf } from "./blueprint.ts";
import { opening } from "./door-side.ts";
import { type Lane, lanes, outOf, sideOf } from "./doorway-lanes.ts";
import { Mason, outlineOf as reveal } from "./geometry-builder.ts";
import { HALLS } from "./halls.ts";
import { hingeOf, jambsOf, turnOf } from "./hinge.ts";
import type { Point } from "./plan.ts";
import { wings } from "./revolving-wings.ts";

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
const checkCut = (lane: Lane, ring: Point[]) => {
  const face = opening(lane, 0),
    { half, low, high, head, spring } = face;
  assert.deepEqual(reveal({ at: 0, half, low: 0, top: lane.high, head, spring, round: false }), ring);
  carve(lane, face);
  try {
    const arc = arches[0],
      size = sizes[0];
    assert.equal(places[0].x, face.at[0]);
    assert.equal(places[0].y, face.at[1]);
    assert.equal(size.x, half);
    assert.equal(size.y, low);
    assert.equal(size.z, high);
    assert.equal(arc.w, Number(ring.length > 4));
    for (const [x, y] of ring.slice(2)) {
      if (arc.w) assert.ok(Math.abs(Math.hypot(Math.abs(x) + arc.x, y + low - arc.y) - Math.sqrt(arc.z)) < MILLIMETRE);
    }
  } finally {
    fill(lane);
  }
};
const jambs = (h: Blueprint, { door, high }: Lane) => {
  const frame = h.door.case;
  if (!frame) return null;
  const { at } = jambsOf(door, high, frame);
  let half = Infinity,
    outer = -Infinity,
    inner = Infinity,
    lintel = Infinity;
  for (let i = 0; i < at.length; i += 3) {
    const x = at[i],
      y = -at[i + 2],
      z = at[i + 1] - door.street,
      side = Math.abs(sideOf(door, x, y)),
      depth = outOf(door, x, y);
    if (z < 0) {
      half = Math.min(half, side);
      outer = Math.max(outer, depth);
      inner = Math.min(inner, depth);
    } else lintel = Math.min(lintel, z);
  }
  assert.ok(Math.abs(half - door.half) < MILLIMETRE);
  assert.ok(Math.abs(lintel - high) < MILLIMETRE);
  return { half, outer, inner, lintel };
};
const measure = (h: Blueprint, l: Lane, k: number) => {
  const { door, high } = l,
    d = doorsOf(h)[k],
    face = opening(l, 0),
    made = d.leaves ?? h.door.leaves,
    [x, y] = placed(h).page(d.at),
    front = outOf(door, x, y),
    frame = jambs(h, l),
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
  checkCut(l, ring);
  for (const side of [-1, 1]) {
    const hinge = hingeOf(door, high, made, side, { body: [1, 1, 1], wood: glass, glass }),
      pivot = outOf(door, hinge.position.x, -hinge.position.z),
      along = sideOf(door, hinge.position.x, -hinge.position.z),
      points: Vector3[] = [];
    assert.ok(
      Math.abs(Math.sin(hinge.rotation.y) + door.out[0]) < MILLIMETRE &&
        Math.abs(Math.cos(hinge.rotation.y) - door.out[1]) < MILLIMETRE,
      h.id,
    );
    errors.hinge = Math.max(errors.hinge, Math.abs(along - side * d.open), Math.abs(pivot - front));
    hinge.traverse((m) => {
      if (!(m instanceof Mesh)) return;
      m.updateMatrix();
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const v = new Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrix);
        points.push(v);
        v.y += hinge.position.y - face.low;
        const depth = pivot - v.z;
        errors.depth = Math.max(errors.depth, depth - front, -depth);
        errors.outline = Math.max(errors.outline, over(along + v.x, v.y));
      }
    });
    assert.ok(points.length);
    assert.ok(-side * turnOf(side, 1) > 0 && -side * turnOf(side, 1) <= Math.PI / 2);
    for (const v of points) {
      assert.ok(-side * v.x >= -MILLIMETRE && v.z >= -MILLIMETRE);
      assert.ok(Math.hypot(v.x, v.z) <= d.open + MILLIMETRE);
    }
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
      const a = turnOf(side, n / (steps || 1)),
        c = Math.cos(a),
        s = Math.sin(a);
      for (const p of points) {
        const u = along + p.x * c + p.z * s,
          depth = pivot + p.x * s - p.z * c;
        if (depth <= front && depth >= 0) errors.wall = Math.max(errors.wall, over(u, p.y));
        if (frame && depth <= frame.outer && depth >= frame.inner)
          errors.frame = Math.max(errors.frame, Math.abs(u) - frame.half, p.y - frame.lintel);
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

test("the whole swept cylinder of each revolving entrance clears both jambs and the lintel", () => {
  for (const h of HALLS) {
    const rotors = h.things.filter((t) => t.kind === "revolving"),
      doors = doorsOf(h).filter((d) => (d.leaves ?? h.door.leaves) === "revolving");
    assert.equal(rotors.length, doors.length);
    for (const [i, d] of doors.entries()) {
      const rotor = rotors[i],
        r = rotor.size[0] / 2,
        frame = new Mason(),
        pane = new Mason(),
        a = (d.turn * Math.PI) / 180,
        offset = Math.abs((rotor.at[0] - d.at[0]) * Math.sin(a) - (rotor.at[1] - d.at[1]) * Math.cos(a));
      wings(frame, pane, r);
      for (const { at } of [frame, pane]) {
        assert.ok(at.length);
        for (let j = 0; j < at.length; j += 3) {
          assert.ok(offset + Math.hypot(at[j], at[j + 2]) <= d.open);
          assert.ok(at[j + 1] >= 0 && at[j + 1] <= d.high);
        }
      }
    }
  }
});
