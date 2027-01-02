import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { paned } from "./panes.ts";

const air = new THREE.Color(0.5, 0.6, 0.7),
  black = new THREE.Color(0, 0, 0);

test("by day the panes show the air outside, brighter", () => {
  assert.deepEqual(paned(new THREE.Color(), air, 0, 2).toArray(), [1, 1.2, 1.4]);
});

test("at night the panes are a dark blue sky and never black, however dark the air", () => {
  const seen = paned(new THREE.Color(), black, 1, 1.7);
  assert.ok(seen.r > 0.01 && seen.b > seen.r);
  assert.ok(seen.b < 0.2);
});
