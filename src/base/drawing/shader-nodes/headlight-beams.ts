import { instanceColor, positionGeometry, smoothstep } from "three/tsl";
import * as THREE from "three/webgpu";
import { now } from "./frame-uniforms.ts";

const drawn = (): THREE.MeshBasicNodeMaterial => {
  const material = new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -6,
      polygonOffsetUnits: -12,
    }),
    along = positionGeometry.z.add(0.5),
    side = positionGeometry.x.abs().mul(2),
    light = smoothstep(0, 0.12, along)
      .mul(along.oneMinus().pow(1.6))
      .mul(smoothstep(1, 0.1, side.div(along.mul(0.55).add(0.45))));
  material.colorNode = instanceColor.mul(light).mul(0.42).mul(now.night);
  return material;
};
export const headbeams = (scene: THREE.Object3D, most: number): THREE.InstancedMesh => {
  const beams = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), drawn(), most);
  for (let k = 0; k < most; k += 1) beams.setColorAt(k, new THREE.Color(1, 1, 1));
  Object.assign(beams, { frustumCulled: false, renderOrder: 12, count: 0, visible: false, name: "headbeams" });
  scene.add(beams);
  return beams;
};
