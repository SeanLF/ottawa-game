import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { firm, shellOf } from "./items-solid.ts";

const finish = (run: ReturnType<typeof shellOf>) => {
  let step = run.next();
  while (!step.done) step = run.next();
  return step.value && firm(new MeshBVH(step.value, { indirect: true }));
};

test("only drawn instances in the full LOD stand in world coordinates", () => {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), undefined, 2),
    anchor = new THREE.Group(),
    lod = new THREE.LOD(),
    hidden = new THREE.Mesh(new THREE.BoxGeometry(100, 2, 100));
  mesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(2, 0, -3));
  mesh.setMatrixAt(1, new THREE.Matrix4().makeTranslation(60, 0, 0));
  mesh.count = 1;
  lod.addLevel(mesh, 0).addLevel(hidden, 10);
  mesh.visible = false;
  anchor.position.set(10, 0, -5);
  anchor.add(lod);
  const made = finish(shellOf(lod));
  assert.deepEqual(made?.box, [11.5, 7.5, 12.5, 8.5]);
  assert.equal(made.solid.top(12, 8, 0), 1);
});

test("soft parts and the canopy stay clear, but a trunk and the person stand", () => {
  const group = new THREE.Group(),
    canopy = new THREE.Mesh(new THREE.BoxGeometry(9, 9, 9));
  group.add(canopy);
  canopy.name = "tree-leaves";
  assert.equal(finish(shellOf(group)), null);
  group.userData.solidTrunk = { high: 10, rounds: [{ x: 0, y: 0, r: 0.3 }] };
  const tree = finish(shellOf(group));
  assert.ok(tree);
  assert.ok(Math.abs(tree.box[2] - 0.3) < 0.001);
  const person = finish(shellOf(new THREE.Group(), { source: "person", height: 1.8 }));
  assert.ok(person);
  assert.ok(Math.abs(person.solid.top(0, 0, 0) - 1.8) < 0.001);
});

test("walls stop a visitor without a floor under them, mirrored or open at both ends", () => {
  const open = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 30, 24, 1, true).translate(0, 15, 0)),
    hollow = new THREE.Mesh(new THREE.BoxGeometry(6, 30, 6).translate(0, 15, 0)),
    mirrored = hollow.clone();
  hollow.geometry = hollow.geometry.clone();
  hollow.geometry.setDrawRange(0, 18);
  mirrored.scale.x = -1;
  for (const mesh of [open, hollow, mirrored]) {
    const made = finish(shellOf(mesh));
    assert.ok(made);
    assert.ok(made.solid.top(-3, 0, 0) >= 2);
  }
});

test("one walks under a canopy that is only a sheet", () => {
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2).translate(0, 2.6, 0)),
    made = finish(shellOf(sheet));
  assert.equal(made?.solid.top(0, 0, 0), -Infinity);
  assert.ok(Math.abs((made?.solid.under(0, 0, 0) ?? 0) - 0.55) < 0.001);
});
