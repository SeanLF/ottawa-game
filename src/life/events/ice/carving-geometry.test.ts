import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { carvingGeometry } from "./carving-geometry.ts";

test("carvings decode compact attributes into renderable floats", () => {
  const packed = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Uint16BufferAttribute([1, 2, 3], 3))
    .setAttribute("normal", new THREE.Int8BufferAttribute([0, 127, 0], 3, true))
    .setAttribute("_deep", new THREE.Uint8BufferAttribute([128], 1, true))
    .setIndex([0]);
  const mesh = new THREE.Mesh(packed);
  mesh.position.set(10, 0, 0);
  mesh.updateMatrixWorld(true);
  const geometry = carvingGeometry(mesh);
  assert.deepEqual(geometry.attributes.position.array, new Float32Array([11, 2, 3]));
  assert.deepEqual(geometry.attributes.normal.array, new Float32Array([0, 1, 0]));
  assert.deepEqual(geometry.attributes._deep.array, new Float32Array([128 / 255]));
  assert.equal(geometry.index, packed.index);
});
