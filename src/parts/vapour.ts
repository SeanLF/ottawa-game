import * as THREE from "three";
import { uni } from "../core/core";
import { clouds } from "../traffic/plume";

const EACH = 14,
  REACH = 2600;
/** White vapour over the vents of a mill: soft clouds that rise, grow and drift off with the wind, thicker in the cold. Each vent is a place on the map, its height over the sea, its size and how much coal smoke is in it, 0 to 1. The shader moves them all in one draw. */
export const vapour = (vents: readonly (readonly number[])[]): THREE.Mesh => {
  const puff = new THREE.InstancedBufferGeometry(),
    sheet = new THREE.PlaneGeometry(1, 1),
    soot = vents.flatMap(([, , , , dark = 0]) => Array.from({ length: EACH }, () => dark)),
    at = vents.flatMap(([x, y, z, size]) => Array.from({ length: EACH }, () => [x, z, -y, size]).flat());
  puff.index = sheet.index;
  puff
    .setAttribute("position", sheet.attributes.position)
    .setAttribute("spot", new THREE.InstancedBufferAttribute(Float32Array.from(at), 4))
    .setAttribute("soot", new THREE.InstancedBufferAttribute(Float32Array.from(soot), 1));
  puff.instanceCount = vents.length * EACH;
  const mesh = new THREE.Mesh(
    puff,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uT: uni.uT, uNight: uni.uNight, uSeason: uni.uSeason, cloud: { value: clouds() } },
      vertexShader: `attribute vec4 spot; attribute float soot; uniform float uT; uniform vec4 uSeason; varying vec2 at2; varying float thin; varying float up; varying vec2 dark;
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
void main() {
  float k = float(gl_InstanceID), a = h1(k + 0.5), b = h1(k + 17.2), c = h1(k + 43.7), t = fract(uT * 0.045 + float(gl_InstanceID % ${EACH}) / ${EACH}.0 + 0.03 * a), cold = clamp(uSeason.x, 0.0, 1.0), far = spot.w * mix(17.0, 26.0, cold);
  vec3 at = spot.xyz + vec3(far * t * t * 1.3, far * (1.0 - exp(-2.2 * t)), -far * t * t * 0.45) + (vec3(b, c, a) - 0.5) * spot.w * (1.0 + 7.0 * t);
  float size = spot.w * (2.0 + 11.0 * pow(t, 0.75)) * (0.8 + 0.4 * b), turn = a * 6.28318 + (b - 0.5) * 1.6 * t, away = distance(cameraPosition, at); up = position.y + 0.5; dark = vec2(soot, t);
  thin = smoothstep(0.0, 0.07, t) * pow(1.0 - t, 1.4) * mix(0.42, 0.74, cold) * (1.0 - smoothstep(${(REACH * 0.7).toFixed(1)}, ${REACH.toFixed(1)}, away)) * smoothstep(1.0, 9.0, away);
  vec2 q = position.xy * size; q = vec2(q.x * cos(turn) - q.y * sin(turn), q.x * sin(turn) + q.y * cos(turn));
  at2 = (vec2(step(0.5, b), step(0.5, c)) + 0.02 + 0.96 * (position.xy + 0.5)) * 0.5; vec4 v = viewMatrix * vec4(at, 1.0); v.xy += q; gl_Position = thin < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * v;
}`,
      fragmentShader: `uniform float uNight; uniform sampler2D cloud; varying vec2 at2; varying float thin; varying float up; varying vec2 dark; void main() { float a = texture2D(cloud, at2).r * thin; if (a < 0.004) discard; vec3 air = mix(mix(vec3(0.70, 0.73, 0.78), vec3(0.95, 0.96, 0.97), up), mix(vec3(0.13, 0.12, 0.115), vec3(0.46, 0.44, 0.42), dark.y * 0.8 + 0.2 * up), dark.x); gl_FragColor = vec4(mix(air, mix(vec3(0.20, 0.21, 0.26), vec3(0.06, 0.06, 0.075), dark.x), uNight), a);
#include <colorspace_fragment>
}`,
    }),
  );
  Object.assign(mesh, { frustumCulled: false, visible: false, renderOrder: 14, name: "vapour" });
  return mesh;
};
