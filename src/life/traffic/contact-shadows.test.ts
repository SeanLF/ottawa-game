import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three/webgpu";
import rules from "./contact-shadows.json" with { type: "json" };
import { contacts } from "./contact-shadows.ts";

test("one depth-tested contact batch follows different footprints and their road slope", () => {
  const scene = new THREE.Scene(),
    contact = contacts(scene, 2),
    place = new THREE.Matrix4().makeRotationX(0.05).setPosition(3, 4, 5),
    car = { front: 2, rear: -3, wide: 2 };
  contact.begin();
  contact.put(place, car);
  contact.put(new THREE.Matrix4(), { front: 5, rear: -6, wide: 2.55 });
  contact.end();
  assert.equal(scene.children.length, 1);
  const mesh = scene.children[0] as THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshBasicNodeMaterial>;
  assert.equal(mesh.count, 2);
  assert.equal(mesh.material.blending, THREE.MultiplyBlending);
  assert.equal(mesh.material.premultipliedAlpha, true);
  assert.equal(mesh.material.depthWrite, false);
  assert.equal(mesh.material.depthTest, true);
  const pose = new THREE.Matrix4();
  mesh.getMatrixAt(0, pose);
  const expected = new THREE.Vector3(car.wide / 2 + rules.pad, -rules.belowVehicle, car.front + rules.pad).applyMatrix4(
    place,
  );
  assert.ok(new THREE.Vector3(0.5, 0, 0.5).applyMatrix4(pose).distanceTo(expected) < 1e-6);
  contact.begin();
  contact.end();
  assert.equal(mesh.count, 0);
  assert.equal(mesh.visible, false);
});
