import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three/webgpu";
import { covering, OVER } from "./fullscreen-draws.ts";

test("only what fills the whole picture is built at once; a thing in the city may come a moment later", () => {
  const material = new THREE.NodeMaterial(),
    over = Object.assign(new THREE.NodeMaterial(), { name: OVER }),
    sky = Object.assign(new THREE.Mesh(), { name: "Background.mesh" });
  assert.equal(covering({ object: new THREE.QuadMesh(material), material }), true);
  assert.equal(covering({ object: sky, material }), true);
  assert.equal(covering({ object: new THREE.Mesh(), material: over }), true);
  assert.equal(covering({ object: new THREE.Mesh(), material }), false);
});
