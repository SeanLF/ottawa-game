import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { depthOf, jobs, type Shown, shadowed } from "./shaders.ts";

const box = new THREE.BoxGeometry(),
  mesh = (m: THREE.Material, cast = true, g: THREE.BufferGeometry = box): Shown =>
    Object.assign(new THREE.Mesh(g, m), { castShadow: cast });

test("whatever casts a shadow also asks for its shadow shader, so that none is built in a visible frame", () => {
  const wall = new THREE.MeshStandardMaterial(),
    all = jobs([mesh(wall), mesh(new THREE.MeshBasicMaterial(), false)]);
  assert.deepEqual(
    all.map(({ look, cast }) => [look.type, cast]),
    [
      ["MeshStandardMaterial", false],
      ["MeshDepthMaterial", true],
      ["MeshBasicMaterial", false],
    ],
  );
});
test("things that share a look are asked for once, and once more for each way of drawing them", () => {
  const wall = new THREE.MeshStandardMaterial(),
    many = Object.assign(new THREE.InstancedMesh(box, wall, 2), { castShadow: false });
  assert.equal(jobs([mesh(wall, false), mesh(wall, false)]).length, 1);
  assert.equal(jobs([mesh(wall, false), many]).length, 2);
  assert.equal(jobs([mesh(wall, false), mesh(wall, false, new THREE.BufferGeometry())]).length, 2);
});
test("the shadow shader is the one three.js will use: the other side of the wall, and holes where the picture has holes", () => {
  const map = new THREE.Texture();
  assert.equal(shadowed(new THREE.MeshStandardMaterial()).side, THREE.BackSide);
  assert.equal(
    shadowed(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, alphaTest: 0.4, map })).alphaTest,
    0.4,
  );
  assert.equal(shadowed(new THREE.MeshStandardMaterial({ shadowSide: THREE.FrontSide })).side, THREE.FrontSide);
  const own = new THREE.MeshDepthMaterial(),
    tree = mesh(new THREE.MeshStandardMaterial({ map }));
  tree.customDepthMaterial = own;
  assert.equal(depthOf(tree, tree.material as THREE.Material), own);
  assert.equal(own.map, map);
});
