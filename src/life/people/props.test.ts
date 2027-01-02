import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MOVING } from "../../base/drawing/shader-nodes/moving-objects.ts";

const triangle = (): THREE.Group => {
  const g = new THREE.BufferGeometry();
  for (const [name, size] of [
    ["position", 3],
    ["normal", 3],
    ["color", 4],
    ["_part", 1],
  ] as const)
    g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(3 * size), size));
  g.setIndex([0, 1, 2]);
  return new THREE.Group().add(new THREE.Mesh(g));
};

test("a carried or pushed thing is drawn once and casts the real moving shadow as its holder does", async (t) => {
  Object.assign(globalThis, { addEventListener: () => {}, location: new URL("http://localhost/") });
  t.mock.method(GLTFLoader.prototype, "loadAsync", async () => ({ scene: triangle() }));
  t.mock.method(globalThis, "fetch", async () => Response.json({ bone: 0, people: { one: [[0], [0]] } }));
  const { props } = await import("./props.ts"),
    { me, uni } = await import("../../base/core/runtime-globals.ts"),
    scene = new THREE.Scene(),
    things = await props(scene),
    meshes = scene.children as THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material>[];
  assert.ok(meshes.length > 0);
  for (const mesh of meshes) {
    assert.ok(mesh.castShadow && mesh.layers.isEnabled(MOVING), `${mesh.material.name} casts`);
    assert.equal(mesh.material.transparent, false, `${mesh.material.name} is solid`);
  }
  Object.assign(me, { x: 0, y: 0, look: 0, lift: 0 });
  for (const [tick, indoors] of [null, 0].entries()) {
    Object.assign(me, { indoors });
    uni.uT.value = tick;
    things.begin();
    for (const [k, kind] of (["cane", "pram"] as const).entries()) {
      things.put(kind, new THREE.Matrix4().makeTranslation(3, 0, 0), new THREE.Color(1, 1, 1));
      assert.equal(meshes.filter((mesh) => mesh.count > 0).length, k + 1);
    }
  }
});
