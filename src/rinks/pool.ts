import * as THREE from "three";
import { uni } from "../core/core";
import { ASHLAR } from "../water/kinds";
import { built } from "../water/stone";
import { surface } from "../water/surface";
import { beam, BOTH, heap, type Spot } from "../water/sweep";
import { mesh, type Pool } from "./pools";
import { type Loop, outward, type Point, pointOn } from "./turn";

const DROPS = 46;
const spray = (jets: Point[], level: number) => {
  const drop = new THREE.InstancedBufferGeometry(),
    sheet = new THREE.PlaneGeometry(1, 1),
    spots = new Float32Array(jets.length * DROPS * 4);
  jets.forEach(([x, y], j) => {
    for (let k = 0; k < DROPS; k += 1) spots.set([x, level, -y, (k + 0.37 * j) / DROPS], (j * DROPS + k) * 4);
  });
  drop.index = sheet.index;
  drop.setAttribute("position", sheet.attributes.position);
  drop.setAttribute("spot", new THREE.InstancedBufferAttribute(spots, 4));
  drop.instanceCount = jets.length * DROPS;
  const m = new THREE.Mesh(
    drop,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uT: uni.uT, uNight: uni.uNight },
      vertexShader: `attribute vec4 spot; uniform float uT; varying vec2 p; varying float thin;
void main() { float seed = fract(sin(spot.w * 91.7 + spot.x) * 4375.5), t = fract(uT * 0.95 + spot.w + seed * 0.3), a = seed * 6.283, out1 = 0.05 + 0.20 * fract(seed * 7.3); vec3 at = spot.xyz + vec3(cos(a) * out1 * t, 4.0 * 0.95 * t * (1.0 - t), sin(a) * out1 * t); p = position.xy * 2.0; thin = 0.75 - 0.4 * t;
vec4 v = viewMatrix * vec4(at, 1.0); v.xy += position.xy * vec2(0.05 + 0.04 * t, 0.05 + 0.13 * abs(1.0 - 2.0 * t)); gl_Position = projectionMatrix * v; }`,
      fragmentShader: `uniform float uNight; varying vec2 p; varying float thin; void main() { float r = max(0.0, 1.0 - dot(p, p)); gl_FragColor = vec4(mix(vec3(0.84, 0.90, 0.94), vec3(0.30, 0.33, 0.40), uNight), r * thin);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 12;
  return m;
};
const rimmed = (loop: Loop, [wide, high]: Pool["rim"], level: number, ground: (x: number, y: number) => number) => {
  const h = heap(),
    n = Math.round(loop.long / 0.8),
    at = (k: number): Point => {
      const s = (k * loop.long) / n,
        [x, y] = pointOn(loop, s),
        [nx, ny] = outward(loop, s);
      return [x + (nx * wide) / 2, y + (ny * wide) / 2];
    };
  for (let k = 0; k < n; k += 1) {
    const a = at(k),
      b = at((k + 1) % n),
      low = Math.min(ground(...a), ground(...b)) - 0.2;
    beam(h, [...a, low] as Spot, [...b, low] as Spot, wide, level + high - low, ASHLAR, -9, BOTH);
  }
  return built(h);
};
export const raised = (
  { loop, rim, water, jets }: Pool,
  level: number,
  ground: (x: number, y: number) => number,
): { group: THREE.Group; wet: THREE.Group } => {
  const group = new THREE.Group(),
    wet = new THREE.Group(),
    [rows, faces] = mesh(loop, level + water, rim[1] - water);
  wet.add(surface(rows, faces, []));
  if (jets.length) wet.add(spray(jets, level + water));
  group.name = "pool";
  group.add(rimmed(loop, rim, level, ground), wet);
  return { group, wet };
};
