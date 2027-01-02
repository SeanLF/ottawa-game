import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three/webgpu";
import { shiftOf, sign, signsOf } from "./sign-scene.ts";

test("a sign is drawn apart from its scene and goes when its place is taken out", () => {
  const scene = new THREE.Scene(),
    drawn = new THREE.Mesh(),
    place = sign(scene, drawn);
  assert.equal(place.parent, scene);
  assert.equal(drawn.parent, signsOf(scene));
  scene.remove(place);
  assert.equal(drawn.parent, null);
  scene.add(place);
  assert.equal(drawn.parent, signsOf(scene));
  assert.notEqual(signsOf(new THREE.Scene()), signsOf(scene));
});
test("the shift leads from a steady point of the picture to the same point in the shaken depth", () => {
  const camera = new THREE.PerspectiveCamera(45, 1.5, 0.1, 100),
    steady = camera.projectionMatrix.clone(),
    shaken = steady.clone().premultiply(new THREE.Matrix4().makeTranslation(0.02, -0.03, 0)),
    on = (m: THREE.Matrix4) => {
      const p = new THREE.Vector3(0.4, -0.7, -9).applyMatrix4(m);
      return [(p.x + 1) / 2, (1 - p.y) / 2];
    },
    [x, y] = shiftOf(steady, shaken),
    [a, b] = [on(steady), on(shaken)];
  assert.ok(Math.abs(a[0] + x - b[0]) < 1e-9);
  assert.ok(Math.abs(a[1] + y - b[1]) < 1e-9);
});
