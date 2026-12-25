import * as THREE from "three";
import { uni } from "./core";

const EACH = 44;
/** Where on a machine something comes out, and how fast; metres and metres per second in the machine's own axes: left, up, ahead. */
export interface Jet { at: number[]; to: number[]; fume?: boolean }
/** Snow thrown off a blade, a brush or a blower, and the breath of a diesel in the cold. Each grain follows its own throw, worked out from the clock alone; one draw call for all machines. */
export const plume = (scene: THREE.Scene, most = 12) => {
  const puff = new THREE.InstancedBufferGeometry(), sheet = new THREE.PlaneGeometry(1, 1), make = () => new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4, false, EACH).setUsage(THREE.DynamicDrawUsage), root = make(), way = make(), drift = make();
  puff.index = sheet.index;
  puff.setAttribute("position", sheet.attributes.position).setAttribute("root", root).setAttribute("way", way).setAttribute("drift", drift);
  const mesh = new THREE.Mesh(puff, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uT: uni.uT, uNight: uni.uNight },
    vertexShader: `attribute vec4 root; attribute vec4 way; attribute vec4 drift; uniform float uT; varying vec2 p; varying float thin; varying float fume;
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
void main() {
  float k = float(gl_InstanceID % ${EACH}), a = h1(k + 0.5), b = h1(k + 17.2), c = h1(k + 43.7); p = position.xy * 2.0; fume = way.w;
  float lasts = fume > 0.5 ? 2.6 : 0.55 + 0.32 * max(0.0, way.y), t = fract(uT / lasts + a), s = t * lasts; vec3 at = root.xyz, side = vec3(b - 0.5, c - 0.5, h1(k + 71.0) - 0.5); float size;
  if (fume > 0.5) { at += vec3(0.0, 0.75 * s + 0.12 * s * s, 0.0) - drift.xyz * s * 0.8 + side * (0.08 + 0.45 * t) + vec3(sin(uT * 0.7 + k), 0.0, cos(uT * 0.6 + k)) * 0.12 * t; size = 0.10 + 0.62 * t; thin = smoothstep(0.0, 0.08, t) * (1.0 - t) * (1.0 - t) * 0.34; }
  else { at += way.xyz * s * (0.72 + 0.5 * b) + side * (0.10 + 0.9 * t) * (0.35 + 0.16 * length(way.xyz)) - vec3(0.0, 4.9 * s * s, 0.0) - drift.xyz * s * 0.25; float big = step(0.72, c); size = mix(0.045 + 0.07 * b, 0.22 + 0.5 * t, big); at.y = max(at.y, root.w - 0.02); thin = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.7, 1.0, t)) * mix(0.95, 0.30, big); }
  thin *= drift.w; vec4 v = viewMatrix * vec4(at, 1.0); v.xy += position.xy * size; gl_Position = thin < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * v; }`,
    fragmentShader: `uniform float uNight; varying vec2 p; varying float thin; varying float fume; void main() { float r = max(0.0, 1.0 - dot(p, p)); vec3 snow = mix(vec3(0.93, 0.96, 1.0), vec3(0.24, 0.27, 0.36), uNight), smoke = mix(vec3(0.72, 0.74, 0.78), vec3(0.22, 0.22, 0.26), uNight); gl_FragColor = vec4(mix(snow, smoke, fume), smoothstep(0.0, 0.5, r) * thin);
#include <colorspace_fragment>
}`,
  })), at = new THREE.Vector3(), to = new THREE.Vector3();
  Object.assign(mesh, { frustumCulled: false, visible: false, renderOrder: 14, name: "plume" });
  scene.add(mesh);
  let count = 0;
  return {
    begin: (): void => { count = 0; },
    /** One jet of the machine that stands at `place` on ground of this height and drives with this velocity (east, north). */
    put: (place: THREE.Matrix4, jet: Jet, strength: number, floor: number, vx: number, vy: number): void => {
      if (count >= most || strength < 0.02) return;
      at.fromArray(jet.at).applyMatrix4(place); to.fromArray(jet.to).transformDirection(place).multiplyScalar(Math.hypot(...jet.to));
      root.setXYZW(count, at.x, at.y, at.z, floor); way.setXYZW(count, to.x, to.y, to.z, jet.fume ? 1 : 0); drift.setXYZW(count, vx, 0, -vy, strength); count += 1;
    },
    end: (): void => { puff.instanceCount = count * EACH; mesh.visible = count > 0; if (count) root.needsUpdate = way.needsUpdate = drift.needsUpdate = true; },
  };
};
