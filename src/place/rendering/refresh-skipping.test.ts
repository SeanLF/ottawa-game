import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three/webgpu";
import { gone, resting, versions } from "./refresh-skipping.ts";

test("a shape that swaps its index or a list of points for another one is new, even at the same version", () => {
  const g = new THREE.PlaneGeometry(),
    o = new THREE.Mesh(g),
    was = versions(o, g);
  assert.equal(versions(o, g), was);
  g.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2]), 1));
  const swapped = versions(o, g);
  assert.notEqual(swapped, was);
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3));
  assert.notEqual(versions(o, g), swapped);
});

test("a shape whose points left the graphics card is new, because it shared them with one that was thrown away", () => {
  const g = new THREE.PlaneGeometry(),
    o = new THREE.Mesh(g),
    was = versions(o, g);
  assert.ok(g.index);
  gone(g.index);
  assert.notEqual(versions(o, g), was);
});

test("a thing in a bundle is read in full when the bundle is recorded again and at least every 24 frames, and rests between", () => {
  const full = 2,
    nodeFrame = { frameId: 0, renderId: 0 },
    nodes = { needsRefresh: () => full, nodeFrame },
    object = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshStandardMaterial()),
    bundle = { version: 0 },
    monitor = { renderId: -1 },
    item = {
      object,
      geometry: object.geometry,
      material: object.material,
      camera: new THREE.OrthographicCamera(),
      bundle,
      initialCacheKey: 0,
      getMonitor: () => monitor,
    };
  resting(nodes as never);
  const reads = (frames: number): number => {
    let all = 0;
    for (let k = 0; k < frames; k += 1) {
      nodeFrame.frameId += 1;
      nodeFrame.renderId += 1;
      if ((nodes.needsRefresh as (one: unknown) => number)(item) === full) all += 1;
    }
    return all;
  };
  reads(60);
  const calm = reads(48);
  assert.ok(calm >= 2 && calm <= 3, `${calm} reads in 48 frames`);
  bundle.version += 1;
  nodeFrame.frameId += 100;
  assert.equal(reads(1), 1);
  assert.equal(reads(5), 0);
});
