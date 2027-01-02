import {
  attribute,
  float,
  mix,
  positionGeometry,
  smoothstep,
  texture,
  uniform,
  uv,
  varying,
  vec2,
  vec3,
} from "three/tsl";
import * as THREE from "three/webgpu";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";

const FAR = 0.4,
  LASTS = 4,
  SPOTS = [
    [-0.13, 0.06, 0.2, 0],
    [0.15, -0.02, 0.15, 2],
    [0.02, 0.1, 0.12, 1],
  ] as const;
export const goggles = (scene: THREE.Scene, map: THREE.Texture) => {
  const age = uniform(1),
    tint = uniform(new THREE.Vector3()),
    at = varying(
      uv()
        .add(vec2(attribute<"float">("cell", "float"), 1))
        .div(vec2(4, 2)),
    ),
    a = smoothstep(0.3, 0.7, texture(map, at).a).mul(smoothstep(0.55, 1.0, age).oneMinus()),
    paint = new THREE.MeshBasicNodeMaterial(),
    colour = new THREE.Color(),
    place: number[] = [],
    uvs: number[] = [],
    cell: number[] = [],
    index: number[] = [];
  Object.assign(paint, {
    transparent: true,
    depthTest: false,
    depthWrite: false,
    fog: false,
    positionNode: positionGeometry.sub(vec3(0, age.mul(age).mul(0.05), 0)),
    colorNode: tint.mul(mix(float(1), float(0.45), now.night)),
    opacityNode: a.mul(0.94),
    maskNode: a.greaterThanEqual(0.01),
  });
  SPOTS.forEach(([x, y, r, k], q) => {
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      place.push(x + (a - 0.5) * r * 2, y + (b - 0.5) * r * 2, 0);
      uvs.push(a, b);
      cell.push(k);
    }
    index.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3);
  });
  const g = new THREE.BufferGeometry()
      .setIndex(index)
      .setAttribute("position", new THREE.Float32BufferAttribute(place, 3))
      .setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2))
      .setAttribute("cell", new THREE.Float32BufferAttribute(cell, 1)),
    mesh = new THREE.Mesh(g, paint);
  let since = -99;
  Object.assign(mesh, { name: "paint-goggles", frustumCulled: false, visible: false, renderOrder: 40 });
  scene.add(mesh);
  return {
    hit: (code: number): void => {
      since = now.time.value;
      colour.set(code);
      tint.value.set(colour.r, colour.g, colour.b);
    },
    step: (camera: THREE.Camera): void => {
      const gone = (now.time.value - since) / LASTS;
      mesh.visible = gone < 1;
      if (!mesh.visible) return;
      age.value = gone;
      mesh.quaternion.copy(camera.quaternion);
      mesh.position.set(0, 0, -FAR).applyQuaternion(camera.quaternion).add(camera.position);
    },
    stow: (): void => {
      scene.remove(mesh);
      g.dispose();
      paint.dispose();
    },
  };
};
