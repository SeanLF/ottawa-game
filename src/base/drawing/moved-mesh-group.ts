import * as THREE from "three";
import { moves } from "./shader-nodes/moving-objects.ts";

export const movedMeshGroup = (geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Group => {
  const group = new THREE.Group(),
    mesh = moves(new THREE.Mesh(geometry, material));
  mesh.receiveShadow = true;
  group.add(mesh);
  return group;
};
