import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { instancedMesh } from "./instanced-mesh.ts";

test("an instanced mesh starts hidden, named and added to its scene", () => {
  const scene = new THREE.Scene(),
    geometry = new THREE.BoxGeometry(1, 1, 1),
    material = new THREE.MeshBasicMaterial(),
    mesh = instancedMesh(scene, geometry, material, "boxes", 7);
  assert.equal(mesh.name, "boxes");
  assert.equal(mesh.count, 0);
  assert.equal(mesh.visible, false);
  assert.equal(mesh.instanceMatrix.count, 7);
  assert.equal(scene.children[0], mesh);
});
