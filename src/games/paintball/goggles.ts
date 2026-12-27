import * as THREE from "three";
import { uni } from "../../core/core";

const FAR = 0.4,
  LASTS = 4,
  SPOTS = [
    [-0.13, 0.06, 0.2, 0],
    [0.15, -0.02, 0.15, 2],
    [0.02, 0.1, 0.12, 1],
  ] as const;
/** Paint on his own goggles: it runs down and is wiped off after a few seconds. */
export const goggles = (scene: THREE.Scene, map: THREE.Texture) => {
  const paint = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: { map: { value: map }, tone: { value: new THREE.Color() }, age: { value: 1 }, uNight: uni.uNight },
    vertexShader:
      "attribute float cell; varying vec2 vAt; uniform float age; void main() { vAt = (uv + vec2(cell, 1.0)) / vec2(4.0, 2.0); vec3 p = position; p.y -= age * age * 0.05; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
    fragmentShader:
      "uniform sampler2D map; uniform vec3 tone; uniform float age; uniform float uNight; varying vec2 vAt; void main() { float a = smoothstep(0.3, 0.7, texture2D(map, vAt).a) * (1.0 - smoothstep(0.55, 1.0, age)); if (a < 0.01) discard; gl_FragColor = vec4(tone * mix(1.0, 0.45, uNight), a * 0.94); }",
  });
  const at: number[] = [],
    uv: number[] = [],
    cell: number[] = [],
    index: number[] = [];
  SPOTS.forEach(([x, y, r, k], q) => {
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      at.push(x + (a - 0.5) * r * 2, y + (b - 0.5) * r * 2, 0);
      uv.push(a, b);
      cell.push(k);
    }
    index.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3);
  });
  const g = new THREE.BufferGeometry()
      .setIndex(index)
      .setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
      .setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
      .setAttribute("cell", new THREE.Float32BufferAttribute(cell, 1)),
    mesh = new THREE.Mesh(g, paint);
  let since = -99;
  Object.assign(mesh, { name: "paint-goggles", frustumCulled: false, visible: false, renderOrder: 40 });
  scene.add(mesh);
  return {
    all: [mesh],
    hit: (tone: number): void => {
      since = uni.uT.value;
      paint.uniforms.tone.value.set(tone);
    },
    step: (camera: THREE.Camera): void => {
      const age = (uni.uT.value - since) / LASTS;
      mesh.visible = age < 1;
      if (!mesh.visible) return;
      paint.uniforms.age.value = age;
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
