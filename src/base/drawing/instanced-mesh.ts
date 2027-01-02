import * as THREE from "three";

export const instancedMesh = (
  scene: THREE.Scene,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  name: string,
  most: number,
): THREE.InstancedMesh => {
  const mesh = new THREE.InstancedMesh(geometry, material, most);
  Object.assign(mesh, { name, count: 0, visible: false });
  scene.add(mesh);
  return mesh;
};
