import * as THREE from "three";
import { grouped } from "./panes";

export const glass = (): THREE.MeshStandardMaterial => {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.12, metalness: 0 });
  m.name = "pane";
  return m;
};
export const clear = (): THREE.MeshStandardMaterial => {
  const m = new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide,
    roughness: 0.08,
    metalness: 0,
    transparent: true,
    depthWrite: false,
  });
  m.name = "clearpane";
  return m;
};
export const glow = (): THREE.MeshStandardMaterial => {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5, vertexColors: true });
  m.name = "lampglass";
  return m;
};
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
