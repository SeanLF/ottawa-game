import assert from "node:assert/strict";
import { test } from "node:test";
import { uv, vec3 } from "three/tsl";
import * as THREE from "three/webgpu";
import { ofObject, readsOwn } from "./object-colour.ts";

test("pictures with two names start apart and one name stays one picture, because three.js merges by the first value", () => {
  const first = (name: string) => (ofObject.picture(name, uv()) as unknown as { value: { uuid: string } }).value.uuid;
  assert.notEqual(first("mask"), first("drive"));
  assert.notEqual(first("mask"), first("air"));
  assert.equal(first("mask"), first("mask"));
});

test("a material that reads what each thing says of itself is known, because one meshlet batch draws many things as one", () => {
  const own = new THREE.MeshStandardNodeMaterial(),
    same = new THREE.MeshStandardNodeMaterial();
  own.colorNode = vec3(1, 1, 1).mul(ofObject.number("wet"));
  same.colorNode = vec3(1, 1, 1);
  assert.equal(readsOwn(own), true);
  assert.equal(readsOwn(same), false);
});
