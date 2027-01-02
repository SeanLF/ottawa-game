import * as THREE from "three/webgpu";
import { expect, test } from "vitest";
import { holder } from "../../base/core/placeholder-texture.ts";
import { now } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import { drawnAlone } from "../../checks/shader-text.ts";
import { aged, copperSkin } from "./copper.ts";

test("copper of different ages shares one shader, each with its own colour", async () => {
  const world = { noise: holder(127, 127, 127, 255), land: null, night: now.night },
    geometry = new THREE.PlaneGeometry(1.8, 1.8),
    meshes = [5, 30].map((age) => new THREE.Mesh(geometry, copperSkin(world, aged(age)))),
    {
      texts,
      seen: [brown, green],
    } = await drawnAlone(meshes);
  expect(texts[0]).toBe(texts[1]);
  expect(green[1] / green[0]).toBeGreaterThan((brown[1] / brown[0]) * 1.3);
  geometry.dispose();
});
