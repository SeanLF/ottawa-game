import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { sills } from "./window-sills.ts";

test("the places on a front bench lie where the drawn piece has its bench, and look away from the wall", () => {
  for (const turn of [0, 0.7, -2.4]) {
    const at = new THREE.Object3D(),
      p = { x: 12, y: -7, z: 70, turn };
    at.position.set(p.x, p.z, -p.y);
    at.rotation.y = turn;
    at.scale.set(1.2, 0.9, 1);
    at.updateMatrix();
    for (const s of sills(p, 1.2, 0.9)) {
      const local = new THREE.Vector3(s.x, s.z, -s.y).applyMatrix4(at.matrix.clone().invert()),
        out = new THREE.Vector3(Math.cos(s.face), 0, -Math.sin(s.face)).transformDirection(at.matrix.clone().invert());
      assert.ok(
        local.x > -1.45 && local.x < 1 && local.z > 0.05 && local.z < 0.62 && Math.abs(local.y - 0.52) < 1e-6,
        JSON.stringify(local),
      );
      assert.ok(out.z > 0.99, `${out.z}`);
    }
  }
});
