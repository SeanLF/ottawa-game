import { uniform, vec3 } from "three/tsl";
import * as THREE from "three/webgpu";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";

const REACHES = [1, 1.5, 2.2, 3.1, 4.4, 6.2, 9],
  FADES = 26,
  NIGHT = 0.2,
  DAY = 0.035;
export const glare = (scene: THREE.Scene) => {
  const ball = new THREE.IcosahedronGeometry(1, 3),
    much = uniform(0),
    paint = new THREE.MeshBasicNodeMaterial();
  Object.assign(paint, {
    side: THREE.BackSide,
    depthWrite: false,
    depthFunc: THREE.GreaterDepth,
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.DstColorFactor,
    blendDst: THREE.OneFactor,
    fog: false,
    colorNode: vec3(1.0, 0.8, 0.52).mul(much),
  });
  const balls = new THREE.InstancedMesh(ball, paint, REACHES.length),
    size = new THREE.Matrix4();
  REACHES.forEach((r, k) => {
    balls.setMatrixAt(k, size.makeScale(r, r, r));
  });
  balls.computeBoundingSphere();
  balls.renderOrder = 18;
  balls.visible = false;
  scene.add(balls);
  let left = 0;
  return {
    at: (place: THREE.Vector3, strong = 1): void => {
      balls.position.copy(place);
      left = strong;
    },
    step: (dt: number, _night: number): void => {
      const night = now.night.value;
      balls.visible = left > 0.04;
      much.value = left * (DAY + (NIGHT - DAY) * night);
      left *= Math.exp(-FADES * dt);
    },
    stow: (): void => {
      scene.remove(balls);
      ball.dispose();
      paint.dispose();
      balls.dispose();
    },
  };
};
