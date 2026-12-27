import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three/webgpu";
import { gone, versions } from "./rest.ts";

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
