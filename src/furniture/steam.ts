import { neonStrength, neonWave } from "../neon/shader";
import * as THREE from "three";
import { me, uni } from "../core/core";
import { past } from "../old/shader";
import type { Cover } from "./covers";

export const FEW = 7,
  NEAR = 30,
  SHARE = 9,
  PUFFS = 5;
const steams = (rows: Cover[], x: number, y: number): Cover[] =>
  rows
    .filter(([a, b, , sort, seed]) => !(sort & 5) && seed % SHARE === 0 && Math.hypot(a - x, b - y) < NEAR)
    .sort((p, q) => Math.hypot(p[0] - x, p[1] - y) - Math.hypot(q[0] - x, q[1] - y))
    .slice(0, FEW);
export const steam = (scene: THREE.Scene, height: (x: number, y: number) => number | null) => {
  const at = new THREE.InstancedBufferAttribute(new Float32Array(FEW * PUFFS * 4), 4).setUsage(THREE.DynamicDrawUsage),
    puff = new THREE.InstancedBufferGeometry(),
    sheet = new THREE.PlaneGeometry(1, 1);
  puff.index = sheet.index;
  puff.setAttribute("position", sheet.attributes.position);
  puff.setAttribute("spot", at);
  const mesh = new THREE.Mesh(
    puff,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uT: uni.uT, uNight: uni.uNight, uMe: uni.uMe },
      vertexShader: `attribute vec4 spot; uniform float uT; uniform vec3 uMe; varying vec2 p; varying float thin;
void main() { float t = fract(uT * 0.13 + spot.w), rise = t * 1.7; p = position.xy * 2.0; vec3 at = spot.xyz + vec3(sin(spot.w * 40.0 + uT * 0.4) * 0.12 + rise * rise * 0.22, rise + 0.1, cos(spot.w * 31.0 + uT * 0.3) * 0.12); float far = distance(cameraPosition, at);
thin = smoothstep(0.0, 0.15, t) * (1.0 - t) * (1.0 - t) * (1.0 - smoothstep(${(NEAR * 0.6).toFixed(1)}, ${NEAR}.0, far)) * smoothstep(0.7, 2.2, far); vec4 v = viewMatrix * vec4(at, 1.0); v.xy += position.xy * (0.45 + 1.0 * t); gl_Position = projectionMatrix * v; }`,
      fragmentShader:
        "uniform float uNight; varying vec2 p; varying float thin; void main() { float r = max(0.0, 1.0 - dot(p, p)); gl_FragColor = vec4(mix(vec3(0.86, 0.89, 0.93), vec3(0.30, 0.31, 0.37), uNight), r * thin * 0.42); }",
    }),
  );
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 14;
  mesh.name = "steam";
  scene.add(mesh);
  return (near: Cover[]): void => {
    const snow = uni.uSeason.value.x > 0.5,
      list = snow || neonWave() || uni.uNeon.value.x > 0.5 ? steams(near, me.x, me.y) : [];
    let k = 0;
    for (const [x, y, , , seed] of list) {
      if (past(x, y) || (!snow && neonStrength(x, y, "x") <= 0.5)) continue;
      const z = height(x, y);
      if (z !== null)
        for (let n = 0; n < PUFFS; n += 1, k += 1) at.setXYZW(k, x, z, -y, (seed % 100) / 100 + n / PUFFS);
    }
    puff.instanceCount = k;
    at.needsUpdate = true;
    mesh.visible = k > 0;
  };
};
