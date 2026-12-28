import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { shadow } from "three/tsl";
import { MOVING, without } from "../draw/blocks/moves.ts";

const REACH = 56,
  FINE = 2048;
interface Drawing {
  updateShadow: (frame: THREE.NodeFrame) => void;
}
const standing = (sun: THREE.DirectionalLight): THREE.ShadowNode => {
  const node = shadow(sun, sun.shadow),
    drawing = node as unknown as Drawing,
    all = drawing.updateShadow.bind(node);
  drawing.updateShadow = (frame) => {
    without(() => {
      all(frame);
    });
  };
  return node;
};
export const twoShadows = (sun: THREE.DirectionalLight): void => {
  const near = sun.shadow.clone();
  Object.assign(near.camera, { left: -REACH, right: REACH, top: REACH, bottom: -REACH });
  near.camera.updateProjectionMatrix();
  near.camera.layers.set(MOVING);
  near.mapSize.set(FINE, FINE);
  Object.assign(near, { autoUpdate: true, bias: -0.0004, normalBias: 0.02 });
  const twin = Object.assign(new THREE.DirectionalLight(), {
    shadow: near,
    target: sun.target,
    matrixWorld: sun.matrixWorld,
  });
  const still = standing(sun) as unknown as Node<"float">;
  Object.assign(sun.shadow, { shadowNode: still.mul(shadow(twin, near) as unknown as Node<"float">) });
};
