import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { solidOf } from "./items-solid.ts";

const finish = (run: ReturnType<typeof solidOf>) => {
  let step = run.next();
  while (!step.done) step = run.next();
  return step.value;
};
const ground = () => 0;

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
  const made = finish(solidOf(lod, ground));
  assert.deepEqual(made?.box, [11.5, 7.5, 12.5, 8.5]);
  assert.equal(made.solid.top(12, 8, 0), 1);
});

test("soft parts and the canopy stay clear, but a trunk and the person stand", () => {
  const group = new THREE.Group(),
    canopy = new THREE.Mesh(new THREE.BoxGeometry(9, 9, 9));
  group.add(canopy);
  canopy.name = "tree-leaves";
  assert.equal(finish(solidOf(group, ground)), null);
  group.userData.solidTrunk = 10;
  const tree = finish(solidOf(group, ground));
  assert.ok(tree);
  assert.ok(Math.abs(tree.box[2] - 0.3) < 0.001);
  const person = finish(solidOf(new THREE.Group(), ground, { source: "person", height: 1.8 }));
  assert.ok(person);
  assert.ok(Math.abs(person.solid.top(0, 0, 0) - 1.8) < 0.001);
});
