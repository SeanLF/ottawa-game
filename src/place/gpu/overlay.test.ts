import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three/webgpu";
import { alone } from "./overlay.ts";

test("a room with no view out hides the street while it is drawn, and not after, even when drawing fails", () => {
  const scene = new THREE.Scene(),
    [house, tree, sun] = [new THREE.Group(), new THREE.Group(), new THREE.DirectionalLight()];
  tree.visible = false;
  scene.add(house, tree, sun);
  assert.throws(() =>
    alone(scene, () => {
      assert.deepEqual(
        [house, tree, sun].map((o) => o.visible),
        [false, false, true],
      );
      throw new Error("lost");
    }),
  );
  assert.deepEqual(
    [house, tree, sun].map((o) => o.visible),
    [true, false, true],
  );
});
