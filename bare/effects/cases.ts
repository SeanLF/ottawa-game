import * as THREE from "three";
import { mist } from "../../src/fly/air";

export type Case = () => { mesh: THREE.Mesh | THREE.LineSegments; camera: THREE.Camera };
const facing = (far: number): THREE.PerspectiveCamera => {
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.z = far;
  camera.updateMatrixWorld();
  return camera;
};
export const cases: Readonly<Record<string, Case | undefined>> = {
  burst: () => {
    const mesh = mist();
    mesh.material.uniforms.age.value = 0.35;
    return { mesh, camera: facing(2.6) };
  },
};
