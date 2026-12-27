import * as THREE from "three";
import { uni } from "../core/core";
import { flight } from "./crawler.ts";

const EACH = 84,
  REST = 0.7,
  CELL = 64;
/** Where on a machine something comes out, and how fast; metres and metres per second in the machine's own axes: left, up, ahead. A jet out of a chute turns with it about a point so far ahead. */
export interface Jet {
  at: number[];
  to: number[];
  fume?: boolean;
  chute?: number;
}
/** One soft picture with four torn clouds, shared by snow and smoke. */
export const clouds = (): THREE.DataTexture => {
  const side = CELL * 2,
    data = new Uint8Array(side * side),
    hash = (x: number, y: number) => {
      const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      return s - Math.floor(s);
    };
  const noise = (x: number, y: number) => {
    const a = Math.floor(x),
      b = Math.floor(y),
      u = x - a,
      v = y - b,
      f = u * u * (3 - 2 * u),
      g = v * v * (3 - 2 * v);
    return (
      (hash(a, b) * (1 - f) + hash(a + 1, b) * f) * (1 - g) + (hash(a, b + 1) * (1 - f) + hash(a + 1, b + 1) * f) * g
    );
  };
  for (let y = 0; y < side; y += 1)
    for (let x = 0; x < side; x += 1) {
      const u = (((x % CELL) + 0.5) / CELL) * 2 - 1,
        v = (((y % CELL) + 0.5) / CELL) * 2 - 1,
        own = Math.floor(x / CELL) * 17 + Math.floor(y / CELL) * 41,
        billow = (k: number) => 1 - Math.abs(2 * noise(u * k + own, v * k + own * 1.7) - 1);
      const torn = 0.55 * billow(1.7) + 0.3 * billow(3.6) + 0.15 * billow(7.5),
        far = Math.hypot(u, v) + (0.55 - torn) * 0.75;
      data[y * side + x] = Math.round(
        255 * Math.max(0, Math.min(1, (1 - far) * 1.5)) * Math.max(0, Math.min(1, (1 - Math.hypot(u, v)) * 4)),
      );
    }
  const picture = new THREE.DataTexture(data, side, side, THREE.RedFormat);
  Object.assign(picture, {
    magFilter: THREE.LinearFilter,
    minFilter: THREE.LinearMipmapLinearFilter,
    generateMipmaps: true,
    needsUpdate: true,
  });
  return picture;
};
/** Snow thrown off a blade, a brush or out of a blower, and the breath of a diesel in the cold. Each grain follows its own throw, worked out from the clock alone, and lies beside the way for a moment; one draw call for all machines. */
export const plume = (scene: THREE.Scene, most = 12) => {
  const puff = new THREE.InstancedBufferGeometry(),
    sheet = new THREE.PlaneGeometry(1, 1),
    make = () =>
      new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4, false, EACH).setUsage(THREE.DynamicDrawUsage),
    root = make(),
    way = make(),
    drift = make();
  puff.index = sheet.index;
  puff
    .setAttribute("position", sheet.attributes.position)
    .setAttribute("root", root)
    .setAttribute("way", way)
    .setAttribute("drift", drift);
  const mesh = new THREE.Mesh(
      puff,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uT: uni.uT, uNight: uni.uNight, cloud: { value: clouds() } },
        vertexShader: `attribute vec4 root; attribute vec4 way; attribute vec4 drift; uniform float uT; varying vec2 at2; varying float thin; varying float fume; varying float hard; varying float above;
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
void main() {
  float k = float(gl_InstanceID % ${EACH}), a = h1(k + 0.5), b = h1(k + 17.2), c = h1(k + 43.7), d = h1(k + 71.0), mist = step(0.58, c), lasts = drift.y, t = fract(uT / lasts + a), s = t * lasts; fume = step(0.5, way.w); hard = (1.0 - fume) * (1.0 - mist);
  vec3 side = vec3(b - 0.5, d - 0.5, h1(k + 97.0) - 0.5), push = vec3(drift.x, 0.0, drift.z), at = root.xyz, speed; float size, turn = a * 6.28318, stretch = 0.0;
  if (fume > 0.5) { speed = vec3(0.0, 0.75 + 0.24 * s, 0.0); at += vec3(0.0, 0.75 * s + 0.12 * s * s, 0.0) - push * s * 0.85 + side * (0.05 + 0.5 * t) + vec3(sin(uT * 0.7 + k), 0.0, cos(uT * 0.6 + k)) * 0.14 * t; size = 0.18 + (0.7 + 0.5 * d) * t; turn += (d - 0.5) * 2.4 * t; thin = smoothstep(0.0, 0.08, t) * (1.0 - t) * (1.0 - t) * 0.55; }
  else {
    float fast = length(way.xyz); vec3 go = way.xyz * (0.82 + 0.26 * b) + side * (0.22 + 0.10 * fast); float fall = mix(9.8, 7.4, mist), high = max(0.0, at.y - root.w), lands = (go.y + sqrt(max(0.0, go.y * go.y + 2.0 * fall * high))) / fall, flown = min(s, lands), lying = s - flown;
    speed = go - vec3(0.0, fall * flown, 0.0); at += go * flown - vec3(0.0, 0.5 * fall * flown * flown, 0.0) - push * lying; float u = flown / max(lands, 0.05);
    size = mix(0.014 + 0.034 * b * b, 0.13 + (0.30 + 0.15 * fast) * u * (0.6 + 0.8 * d), mist); stretch = lying > 0.0 ? 0.0 : mix(0.16, 0.14, mist) * length(speed);
    thin = smoothstep(0.0, 0.05, u) * (1.0 - smoothstep(0.0, ${REST.toFixed(1)}, lying)) * mix(0.95, 0.72 * (1.0 - 0.68 * u), mist); at.y += size * mix(0.3, 0.22, mist);
  }
  thin *= drift.w; vec4 v = viewMatrix * vec4(at, 1.0); vec2 along = (viewMatrix * vec4(speed, 0.0)).xy; float l = length(along); along = l > 0.01 && stretch > 0.0 ? along / l : vec2(cos(turn), sin(turn));
  vec2 q = position.xy * size; q.x *= 1.0 + stretch * min(1.0, l / 3.0); q = along * q.x + vec2(-along.y, along.x) * q.y; v.xy += q;
  above = fume > 0.5 ? 1.0 : (at.y + viewMatrix[1][0] * q.x + viewMatrix[1][1] * q.y - root.w) / max(0.04, 0.3 * size);
  at2 = (vec2(step(0.5, d), step(0.5, b)) + 0.02 + 0.96 * (position.xy * vec2(a > 0.5 ? 1.0 : -1.0, 1.0) + 0.5)) * 0.5; gl_Position = thin < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * v;
}`,
        fragmentShader: `uniform float uNight; uniform sampler2D cloud; varying vec2 at2; varying float thin; varying float fume; varying float hard; varying float above; void main() { float c = texture2D(cloud, at2).r, a = mix(c, smoothstep(0.12, 0.4, c), hard) * thin * mix(smoothstep(0.0, 1.0, above), 1.0, hard); if (a < 0.004) discard;
vec3 snow = mix(mix(vec3(0.80, 0.86, 0.95), vec3(0.97, 0.98, 1.0), c), vec3(0.24, 0.27, 0.36), uNight), smoke = mix(mix(vec3(0.60, 0.62, 0.67), vec3(0.80, 0.82, 0.85), c), vec3(0.22, 0.22, 0.26), uNight); gl_FragColor = vec4(mix(snow, smoke, fume), a);
#include <colorspace_fragment>
}`,
      }),
    ),
    at = new THREE.Vector3(),
    to = new THREE.Vector3(),
    upward = new THREE.Vector3(0, 1, 0);
  Object.assign(mesh, { frustumCulled: false, visible: false, renderOrder: 14, name: "plume" });
  scene.add(mesh);
  let count = 0;
  return {
    begin: (): void => {
      count = 0;
    },
    /** One jet of the machine that stands at `place` on ground of this height, drives with this velocity (east, north) and points its chute from 0 (right) to 1 (left). */
    put: (place: THREE.Matrix4, jet: Jet, strength: number, floor: number, vx: number, vy: number, chute = 0): void => {
      if (count >= most || strength < 0.02) return;
      at.fromArray(jet.at);
      to.fromArray(jet.to);
      if (jet.chute !== undefined) {
        at.z -= jet.chute;
        at.applyAxisAngle(upward, chute * Math.PI);
        at.z += jet.chute;
        to.applyAxisAngle(upward, chute * Math.PI);
      }
      at.applyMatrix4(place);
      to.transformDirection(place).multiplyScalar(Math.hypot(...jet.to));
      root.setXYZW(count, at.x, at.y, at.z, floor);
      way.setXYZW(count, to.x, to.y, to.z, jet.fume ? 1 : 0);
      drift.setXYZW(count, vx, jet.fume ? 2.6 : flight(jet.at[1], jet.to[1] * 1.15) * 1.35 + REST, -vy, strength);
      count += 1;
    },
    end: (): void => {
      puff.instanceCount = count * EACH;
      mesh.visible = count > 0;
      if (count) root.needsUpdate = way.needsUpdate = drift.needsUpdate = true;
    },
  };
};
