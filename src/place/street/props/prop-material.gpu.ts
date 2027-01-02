import * as THREE from "three/webgpu";
import { expect, test } from "vitest";
import { holder } from "../../../base/core/placeholder-texture.ts";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import { drawnAlone } from "../../../checks/shader-text.ts";
import { surfaced } from "../../rendering/surfaces.ts";
import { skin } from "./prop-material.ts";

const CLOTH = 0.4;
test("placed things of all styles share one shader, and only today's cloth has no stripes", async () => {
  const world = { noise: holder(127, 127, 127, 255), land: null, night: now.night },
    plane = new THREE.PlaneGeometry(1.8, 1.8).translate(0.31, 0, 0),
    many = plane.attributes.position.count,
    each = (one: number[]) =>
      new THREE.BufferAttribute(new Float32Array(Array.from({ length: many }, () => one).flat()), one.length);
  plane.setAttribute("color", each([0.8, 0.8, 0.8, CLOTH])).setAttribute("eventTint", each([0, 0]));
  const meshes = (["today", "both"] as const).map((style) => {
      const mesh = new THREE.BatchedMesh(1, many, plane.index?.count, surfaced(world, skin(style)).made);
      mesh.setColorAt(mesh.addInstance(mesh.addGeometry(plane)), new THREE.Vector4(1, 1, 1, 1) as never);
      mesh.position.x = -0.31;
      mesh.frustumCulled = false;
      return mesh;
    }),
    {
      texts,
      seen: [plain, striped],
    } = await drawnAlone(meshes);
  expect(texts[0]).toBe(texts[1]);
  expect(striped.slice(0, 3)).not.toEqual(plain.slice(0, 3));
  plane.dispose();
});
