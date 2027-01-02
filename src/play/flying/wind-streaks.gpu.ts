import * as THREE from "three/webgpu";
import { expect, test } from "vitest";
import { drawnAlone } from "../../checks/shader-text.ts";
import { air } from "./wind-streaks.ts";

test("the ring of air is flat, so it is built once", async () => {
  const scene = new THREE.Scene();
  air(scene);
  const ring = scene.getObjectByName("mist") as THREE.Mesh,
    { builds } = await drawnAlone([new THREE.Mesh(ring.geometry, ring.material)]);
  expect(builds).toBe(1);
});
