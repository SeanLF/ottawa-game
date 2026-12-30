import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { shadow } from "three/tsl";
import { MOVING, movingBranches, without } from "../draw/blocks/moves.ts";

const REACH = 56,
  FINE = 2048;
export const shadowSize = (wanted: number, small: boolean, cap: number): number =>
  small ? Math.min(wanted, cap) : wanted;
interface Drawing {
  updateShadow: (frame: THREE.NodeFrame) => void;
}
type Project = Parameters<THREE.StandardDrawingPipeline["project"]>;
export class MovingShadows extends THREE.StandardDrawingPipeline {
  private inside = false;
  private readonly shadowCamera: THREE.Camera;

  constructor(shadowCamera: THREE.Camera) {
    super();
    this.shadowCamera = shadowCamera;
  }

  override project(...args: Project): void {
    const [root, camera, order, list, clipping] = args;
    if (this.inside || camera !== this.shadowCamera || !(root instanceof THREE.Scene)) {
      super.project(...args);
      return;
    }
    const branches = movingBranches(root, camera.layers, order);
    this.inside = true;
    try {
      if (!branches) super.project(...args);
      else for (const [object, inherited] of branches) super.project(object, camera, inherited, list, clipping);
    } finally {
      this.inside = false;
    }
  }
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
const moving = (sun: THREE.DirectionalLight, near: THREE.DirectionalLight["shadow"]): THREE.ShadowNode => {
  const node = shadow(sun, near),
    movingOnly = new MovingShadows(near.camera),
    drawing = node as unknown as Drawing,
    every = drawing.updateShadow.bind(node);
  drawing.updateShadow = (frame) => {
    const renderer = frame.renderer,
      pipeline = renderer?.drawingPipeline;
    if (!renderer || pipeline?.constructor !== THREE.StandardDrawingPipeline || !renderer.sortObjects) {
      every(frame);
      return;
    }
    renderer.drawingPipeline = movingOnly;
    try {
      every(frame);
    } finally {
      renderer.drawingPipeline = pipeline;
    }
  };
  return node;
};
export const nearShadowSize = (): number => FINE;
export const twoShadows = (sun: THREE.DirectionalLight, fine = FINE): void => {
  const near = sun.shadow.clone();
  Object.assign(near.camera, { left: -REACH, right: REACH, top: REACH, bottom: -REACH });
  near.camera.updateProjectionMatrix();
  near.camera.layers.set(MOVING);
  near.mapSize.set(fine, fine);
  Object.assign(near, { autoUpdate: true, bias: -0.0004, normalBias: 0.02 });
  const twin = Object.assign(new THREE.DirectionalLight(), {
    shadow: near,
    target: sun.target,
    matrixWorld: sun.matrixWorld,
  });
  const still = standing(sun) as unknown as Node<"float">;
  Object.assign(sun.shadow, { shadowNode: still.mul(moving(twin, near) as unknown as Node<"float">) });
};
