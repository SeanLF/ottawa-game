import * as THREE from "three";
import { uni } from "../core/core";
import { pulled } from "../planes/look";
import { clouds } from "../traffic/plume";
import type { Point } from "./fight.ts";

/** How a puff looks: its size at first and what it gains in its life in metres, how many seconds it lasts, and 0 for white smoke, 1 for dark smoke, 2 for fire. */
export interface Puff {
  size: number;
  grows: number;
  lasts: number;
  tone: 0 | 1 | 2;
}
const MOST = 1400;
/** Smoke and fire that stay where they were made. A puff is written once and ages by the clock on the graphics card: one draw call for all of them. */
export const smoke = (scene: THREE.Scene) => {
  const sheet = new THREE.PlaneGeometry(1, 1),
    geometry = new THREE.InstancedBufferGeometry(),
    make = (): THREE.InstancedBufferAttribute =>
      new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage),
    born = make(),
    look = make();
  geometry.index = sheet.index;
  geometry.setAttribute("position", sheet.attributes.position).setAttribute("born", born).setAttribute("look", look);
  geometry.instanceCount = MOST;
  for (let k = 0; k < MOST; k += 1) born.setW(k, -1e4);
  for (let k = 0; k < MOST; k += 1) look.setXYZW(k, 1, 0, 1, 0);
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uT: uni.uT, uNight: uni.uNight, cloud: { value: clouds() } },
      vertexShader: `attribute vec4 born; attribute vec4 look; uniform float uT; varying vec2 q; varying float age; varying float tone; varying vec2 part; ${pulled}
void main() {
  age = (uT - born.w) / look.z; tone = look.w; q = position.xy + 0.5;
  float seed = fract(sin(dot(born.xyz, vec3(12.9898, 78.233, 37.719))) * 43758.5453), turn = seed * 6.2832; part = vec2(step(0.5, seed), step(0.5, fract(seed * 7.0)));
  if (age < 0.0 || age >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float size = look.x + look.y * sqrt(age); vec4 v = viewMatrix * vec4(born.xyz + vec3(0.0, tone * age * 1.5, 0.0), 1.0); float far = length(v.xyz);
  size = max(size, far * 0.0012); v.xyz = pulled(v.xyz);
  v.xy += mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy * size * length(v.xyz) / far; gl_Position = projectionMatrix * v;
}`,
      fragmentShader: `uniform sampler2D cloud; uniform float uNight; varying vec2 q; varying float age; varying float tone; varying vec2 part;
void main() {
  float a = texture2D(cloud, (q + part) * 0.5).r, fire = step(1.5, tone), dark = step(0.5, tone) * (1.0 - fire);
  vec3 grey = mix(mix(vec3(0.93), vec3(0.2), dark), vec3(0.09), uNight * 0.85), hot = mix(vec3(1.0, 0.86, 0.5), vec3(0.95, 0.32, 0.08), smoothstep(0.0, 0.6, age));
  gl_FragColor = vec4(mix(grey, hot, fire), a * pow(1.0 - age, 1.4) * mix(0.75, 1.0, fire));
#include <colorspace_fragment>
}`,
    }),
  );
  Object.assign(mesh, { frustumCulled: false, renderOrder: 9.6, name: "smoke in the air", visible: false });
  scene.add(mesh);
  let next = 0,
    until = -Infinity,
    fresh = false;
  return {
    mesh,
    puff: (at: Point, { size, grows, lasts, tone }: Puff): void => {
      const t = uni.uT.value;
      born.setXYZW(next, at.x, at.z, -at.y, t);
      look.setXYZW(next, size, grows, lasts, tone);
      next = (next + 1) % MOST;
      until = Math.max(until, t + lasts);
      fresh = true;
    },
    step: (): void => {
      mesh.visible = uni.uT.value < until;
      if (fresh) {
        born.needsUpdate = look.needsUpdate = true;
        fresh = false;
      }
    },
  };
};
