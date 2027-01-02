import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { appear } from "../../../base/drawing/batch.ts";
import { face, heap } from "./extruded-banks.ts";
import { placed } from "./shore-meshes.ts";

test("two shore walls share one batch, no loose shore mesh, and hiding one hides only its part", () => {
  const scene = new THREE.Scene(),
    make = () => {
      const h = heap();
      face(
        h,
        [
          [0, 0, 0],
          [1, 0, 0],
          [0, 1, 0],
        ],
        [
          [0, 0],
          [1, 0],
          [0, 1],
        ],
        0,
        0,
        0,
      );
      return placed(scene, h);
    },
    a = make(),
    b = make(),
    beds = scene.children.filter((o) => o instanceof THREE.BatchedMesh);
  assert.equal(beds.length, 1);
  assert.equal(beds[0].material.name, "shore");
  let loose = 0;
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh && !(o instanceof THREE.BatchedMesh) && o.material.name === "shore") loose += 1;
  });
  assert.equal(loose, 0);
  appear(a, false);
  assert.equal(a.bed.getVisibleAt(a.instance), false);
  assert.equal(b.bed.getVisibleAt(b.instance), true);
});
