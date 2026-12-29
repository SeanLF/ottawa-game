import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { facing, grounded } from "./items-draw.ts";
import { FRONT_EAST } from "./items-source.ts";

test("every exhibit is put down by its own bounding box", () => {
  for (const [offset, size] of [
    [-3, 2],
    [0, 4],
    [5, 1],
  ] as const) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size).translate(0, offset + size / 2, 0)),
      sunk = new THREE.Group();
    sunk.add(mesh);
    grounded(sunk, 40, -60, 90);
    const box = new THREE.Box3().setFromObject(sunk);
    assert.ok(Math.abs(box.min.y - 90) < 1e-6, `${offset} ${box.min.y}`);
    assert.equal(sunk.position.x, 40);
    assert.equal(sunk.position.z, -60);
  }
});

test("a maker that looks east is turned to the visitor by the source field", () => {
  const object = new THREE.Object3D();
  facing(object, FRONT_EAST);
  assert.equal(object.rotation.y, -Math.PI / 2);
  const still = new THREE.Object3D();
  facing(still);
  assert.equal(still.rotation.y, 0);
});

test("a flat exhibit lies clear of the grass, because two surfaces at one height flash", () => {
  const rug = new THREE.Group();
  rug.add(new THREE.Mesh(new THREE.BoxGeometry(5, 0.02, 5)));
  grounded(rug, 0, 0, 90);
  assert.ok(new THREE.Box3().setFromObject(rug).min.y > 90.05);
});

test("every exhibit is centred on its spot and stands on the ground", () => {
  for (const [dx, dy, dz, size] of [
    [3, 0, -2, 2],
    [-4, 1.5, 5, 3],
    [0, -2, 0, 4],
  ] as const) {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(new THREE.BoxGeometry(size, size, size).translate(dx, dy + size / 2, dz)));
    grounded(group, 40, -60, 90);
    const box = new THREE.Box3().setFromObject(group),
      center = box.getCenter(new THREE.Vector3());
    assert.ok(Math.hypot(center.x - 40, center.z + 60) <= 0.3, `${dx} ${dz} ${center.x} ${center.z}`);
    assert.ok(Math.abs(box.min.y - 90) <= 0.05, `${dy} ${box.min.y}`);
  }
});
