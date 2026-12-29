import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three/webgpu";
import { float, vec3 } from "three/tsl";
import { coachwork } from "./coachwork.ts";

test("car paint reads one picture, so every vehicle stays under the sixteen a shader may use", () => {
  const seen = new Set<object>(),
    made = coachwork(
      { noise: new THREE.Texture(), land: null, night: float(0), wet: float(1) } as never,
      { colour: vec3(1), rough: float(0.3), body: float(1), panel: { at: vec3(0), up: vec3(0, 1, 0) } } as never,
    );
  for (const node of Object.values(made))
    node.traverse((n: object) => {
      if (n instanceof THREE.TextureNode) seen.add(n);
    });
  assert.equal(seen.size, 1);
});
