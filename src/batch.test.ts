import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { appear, hold, release } from "./batch.ts";

const scene = new THREE.Scene(), skin = new THREE.MeshBasicMaterial(), part = () => hold(scene, new THREE.Mesh(new THREE.BoxGeometry(), skin));

test("a piece of a block that is gone can neither stop the frame nor hide the piece that got its number", () => {
  const old = part(), number = old.instance;
  release(old);
  assert.doesNotThrow(() => appear(old, false));
  const next = part();
  assert.equal(next.instance, number);
  appear(old, false);
  release(old);
  assert.equal(next.bed.getVisibleAt(next.instance), true);
});
