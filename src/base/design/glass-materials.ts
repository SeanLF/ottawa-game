import * as THREE from "three";
import { named } from "../drawing/shader-nodes/material-names.ts";
import { grouped } from "./window-grouping.ts";

export const glass = (): THREE.MeshStandardMaterial =>
  named("pane", new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.12, metalness: 0 }));
export const clear = (): THREE.MeshStandardMaterial =>
  named(
    "clearpane",
    new THREE.MeshStandardMaterial({
      side: THREE.DoubleSide,
      roughness: 0.08,
      metalness: 0,
      transparent: true,
      depthWrite: false,
    }),
  );
export const glow = (): THREE.MeshStandardMaterial =>
  named("lampglass", new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5, vertexColors: true }));
export const panes = (mesh: THREE.Mesh): void => {
  const at = mesh.geometry.attributes.position,
    index = mesh.geometry.index?.array ?? Uint32Array.from({ length: at.count }, (_, k) => k),
    v = new THREE.Vector3(),
    spots = new Float32Array(at.count * 3);
  for (let k = 0; k < at.count; k += 1)
    v.fromBufferAttribute(at, k)
      .applyMatrix4(mesh.matrixWorld)
      .toArray(spots, k * 3);
  mesh.geometry.setAttribute("pane", new THREE.BufferAttribute(grouped(spots, index), 2));
};
