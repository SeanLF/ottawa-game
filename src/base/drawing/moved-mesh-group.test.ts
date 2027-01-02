import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { movedMeshGroup } from "./moved-mesh-group.ts";

test("a moved mesh group holds one shadow-receiving mesh", () => {
  const geometry = new THREE.BoxGeometry(1, 1, 1),
    material = new THREE.MeshBasicMaterial(),
    group = movedMeshGroup(geometry, material),
    [mesh] = group.children;
  assert.equal(group.children.length, 1);
  assert.ok(mesh instanceof THREE.Mesh);
  assert.equal(mesh.geometry, geometry);
  assert.equal(mesh.material, material);
  assert.equal(mesh.receiveShadow, true);
});
