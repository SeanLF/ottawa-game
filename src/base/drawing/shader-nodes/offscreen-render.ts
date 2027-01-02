import type * as THREE from "three";

export type Into = (
  target: THREE.RenderTarget,
  scene: THREE.Scene,
  camera: THREE.Camera,
  clear: boolean,
  layer?: number,
) => void;
let own: Into | null = null;
export const drawsInto = (how: Into): void => {
  own = how;
};
export const into: Into = (...all) => own?.(...all);
