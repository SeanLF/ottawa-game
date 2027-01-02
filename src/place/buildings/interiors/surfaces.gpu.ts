import * as THREE from "three/webgpu";
import { expect, test } from "vitest";
import { drawnAlone } from "../../../checks/shader-text.ts";
import { surfaceRow } from "./surface-rows.ts";
import { dressed } from "./surfaces.ts";

const pictured = ["stone", "vault", "marble", "carpet", "wood", "moss", "ruby"] as const;
const numbers = (material: THREE.Material): unknown[] => {
  const found: unknown[] = [],
    { colorNode, normalNode } = material as THREE.MeshStandardNodeMaterial;
  for (const root of [colorNode, normalNode])
    root?.traverse((node) => {
      if ("isUniformNode" in node && "value" in node) found.push(node.value);
    });
  return found;
};

test("rooms of different materials share one shader, each with its own picture size and bump", async () => {
  const looks = dressed(),
    geometry = new THREE.PlaneGeometry(1.8, 1.8),
    ink = new Float32Array(geometry.attributes.position.count * 3).fill(0.5);
  geometry.setAttribute("color", new THREE.BufferAttribute(ink, 3));
  const meshes = pictured.map((role) => new THREE.Mesh(geometry, looks[role])),
    { texts } = await drawnAlone(meshes);
  expect(new Set(texts).size).toBe(1);
  for (const role of pictured) {
    const { size, strength } = surfaceRow(role);
    expect(numbers(looks[role]), role).toEqual(expect.arrayContaining([size, strength * 0.004]));
  }
  geometry.dispose();
});
