import * as THREE from "three";
import { uni } from "../core/core";
import { shared } from "../buildings/facade.glsl.ts";
import { warm } from "./slush";
import rules from "./winter.json";

const { puffs, box, rises, lasts, share } = rules.steam;
export const warmth = (scene: THREE.Scene) => {
  const g = new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.BufferAttribute(
        new Float32Array(puffs * 3).map(() => Math.random()),
        3,
      ),
    ),
    size = { value: 1 };
  const m = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...uni, size },
      vertexShader: `${shared} uniform float uNight; uniform vec4 uSeason; uniform float size; uniform float uFloor; varying float a; varying float grain; ${warm}
void main() { vec2 cell = uMe.xy + mod(position.xy * ${box.toFixed(1)} - uMe.xy, ${box.toFixed(1)}) - ${(box / 2).toFixed(1)}; float own = position.z, t = fract(uT / ${lasts.toFixed(1)} + own * 7.0); vec2 at = cell + vec2(sin(uT * 0.4 + own * 30.0), cos(uT * 0.3 + own * 50.0)) * 0.25 * t;
a = step(own, ${share.toFixed(2)}) * smoothstep(0.75, 0.95, warmAt(cell)) * smoothstep(0.7, 1.0, dreamAt(cell)) * smoothstep(0.2, 0.6, uSeason.x) * sin(t * 3.1416) * (1.0 - smoothstep(18.0, ${(box / 2).toFixed(1)}, distance(cell, uMe.xy))) * mix(0.26, 0.16, uNight); grain = own;
vec4 v = viewMatrix * vec4(at.x + t * 0.35, uFloor + 0.1 + t * ${rises.toFixed(1)}, -at.y, 1.0); a *= smoothstep(1.2, 3.0, -v.z); gl_Position = projectionMatrix * v; gl_PointSize = size * (0.6 + 1.5 * t) / max(-v.z, 0.5); if (a < 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader:
        "varying float a; varying float grain; uniform float uNight; void main() { vec2 p = gl_PointCoord - 0.5; float r = length(p) + 0.05 * sin(atan(p.y, p.x) * 3.0 + grain * 40.0); gl_FragColor = vec4(vec3(mix(0.96, 0.42, uNight)), a * smoothstep(0.5, 0.05, r)); }",
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 21;
  scene.add(m);
  return (snow: number) => {
    m.visible = snow > rules.least && uni.uWave.value.z > 1;
    size.value = innerHeight * Math.min(2, devicePixelRatio);
  };
};
