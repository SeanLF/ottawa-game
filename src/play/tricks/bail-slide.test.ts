import assert from "node:assert/strict";
import { test } from "node:test";
import { Quaternion, type Vector3 } from "three";
import { cellsOf, frame, LIMBS, piecesOf, placed, type Root } from "../../life/physics/ragdoll-pieces.ts";
import { lost, slides } from "./bail-slide.ts";
import { tuck } from "./tuck-pose.ts";

const HERE: Root = { x: 0, y: 0, z: 0, turn: 0, size: 1 },
  flat = () => 70;
test("the ride he fell off slides on, lies on its side, and stands under him when he is up", () => {
  let l = lost("bike", { x: 0, y: 0, z: 70, face: 0, vx: 6, vy: 0 }, 1);
  for (let t = 0; t < 2; t += 1 / 60) l = slides(l, 0, { x: 5, y: 1 }, flat, 1 / 60);
  assert.ok(l.x > 1.5 && l.x < 3 && l.roll > 1.2, JSON.stringify(l));
  for (let g = 0; g < 1; g += 0.02) l = slides(l, g, { x: 5, y: 1 }, flat, 1 / 60);
  l = slides(l, 1, { x: 5, y: 1 }, flat, 1 / 60);
  assert.ok(Math.hypot(l.x - 5, l.y - 1, l.roll) < 1e-6);
});
const standing = (): Float32Array => {
  const pieces = placed(),
    f = frame("Male_Adult"),
    out = new Float32Array(f.bones.length * 12);
  LIMBS.forEach((_, i) => {
    pieces[i].at.copy(f.holds[i]);
    pieces[i].turn.copy(new Quaternion());
  });
  cellsOf("Male_Adult", pieces, HERE, out);
  return out;
};
const ends = (cells: Float32Array, limb: (typeof LIMBS)[number], bone: string): Vector3 => {
  const pieces = placed(),
    f = frame("Male_Adult"),
    k = LIMBS.indexOf(limb);
  piecesOf("Male_Adult", cells, HERE, pieces);
  return f.at(bone).clone().sub(f.holds[k]).applyQuaternion(pieces[k].turn).add(pieces[k].at);
};
test("his feet come up as far as he draws them, nearer to each other, and his hips stay", () => {
  const cells = standing(),
    was = { l: ends(cells, "calf_l", "foot_l"), r: ends(cells, "calf_r", "foot_r") },
    hips = ends(cells, "pelvis", "pelvis");
  tuck(cells, { tucks: 0.42, reach: 0 });
  const l = ends(cells, "calf_l", "foot_l"),
    r = ends(cells, "calf_r", "foot_r");
  assert.ok(Math.abs(l.y - was.l.y - 0.42) < 0.01 && Math.abs(r.y - was.r.y - 0.42) < 0.01, `${l.y - was.l.y}`);
  assert.ok(Math.abs(l.x - r.x) < Math.abs(was.l.x - was.r.x));
  assert.ok(ends(cells, "pelvis", "pelvis").distanceTo(hips) < 1e-6);
});
test("in a grab his hand comes to his feet", () => {
  const cells = standing(),
    far = (): number => {
      const h = ends(cells, "lowerarm_r", "hand_r"),
        a = ends(cells, "calf_l", "foot_l"),
        b = ends(cells, "calf_r", "foot_r");
      return h.distanceTo(a.add(b).multiplyScalar(0.5));
    },
    was = far();
  tuck(cells, { tucks: 0.46, reach: 1 });
  assert.ok(was > 0.6 && far() < 0.35, `${was} ${far()}`);
});
test("his soles stay level on the deck however far his knees come up", () => {
  const cells = standing(),
    o = frame("Male_Adult").bones.indexOf("foot_l") * 12,
    was = cells.slice(o, o + 12);
  tuck(cells, { tucks: 0.46, reach: 1 });
  for (const k of [0, 1, 2, 4, 5, 6, 8, 9, 10]) assert.ok(Math.abs(cells[o + k] - was[k]) < 1e-6);
  assert.ok(Math.abs(cells[o + 7] - was[7] - 0.46) < 0.01);
});
