import * as THREE from "three";
import { uni } from "../core/core";

export const quads = (each: number, many = 1) => {
  const count = each * many;
  const g = new THREE.InstancedBufferGeometry(),
    seat = new Float32Array(count * 4);
  g.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (let k = 0; k < count; k += 1) {
    const a = k * 2.399,
      r = Math.sqrt(((k % each) + 0.4) / each);
    seat.set([Math.cos(a) * r, Math.sin(a) * r, (k * 0.618) % 1, 1 - r], k * 4);
  }
  g.setAttribute("seat", new THREE.InstancedBufferAttribute(seat, 4));
  g.instanceCount = count;
  return g;
};
const noise =
  "float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }";
/** One great fire stands where its mesh stands; many small ones carry their place and size in `spot`. */
const from = (many: boolean) => (many ? "attribute vec4 spot;" : ""),
  rooted = (many: boolean, size = "1.0") =>
    many ? "vec3 root = spot.xyz; float sized = spot.w;" : `vec3 root = modelMatrix[3].xyz; float sized = ${size};`;
const facing = "vec2 side = normalize(vec2(cameraPosition.z - root.z, root.x - cameraPosition.x));";
export const flames = (size = 1, foot = 0.76, many = false) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uT: uni.uT, uNight: uni.uNight, uForm: { value: new THREE.Vector2(size, foot) } },
    vertexShader: `attribute vec4 seat; ${from(many)} uniform float uT; uniform vec2 uForm; varying vec2 vUv; varying vec2 vSeed; ${noise}
void main() { ${rooted(many, "uForm.x")} ${facing} float live = 0.75 + 0.5 * n2(vec2(uT * 2.2 + seat.z * 40.0, seat.z * 9.0)), tall = (0.42 + 0.62 * seat.w) * live, wide = 0.34 + 0.22 * seat.w; vUv = vec2(position.x + 0.5, position.y); vSeed = vec2(seat.z * 57.0, live); vec2 wind = vec2(n2(vec2(uT * 0.5, 3.0)) - 0.4, n2(vec2(uT * 0.4, 8.0)) - 0.5) * 0.5 * position.y * position.y; vec3 p = root + vec3(0.0, uForm.y, 0.0) + sized * vec3(seat.x * 0.34 + wind.x, position.y * tall, seat.y * 0.34 + wind.y); p.xz += side * position.x * wide * sized; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float uT; uniform float uNight; varying vec2 vUv; varying vec2 vSeed; ${noise}
void main() { vec2 p = vUv; float up = p.y, x = (p.x - 0.5) * 2.0 + (n2(vec2(p.x * 2.0 + vSeed.x, up * 2.6 - uT * 3.4)) - 0.5) * 1.1 * up; float body = sqrt(clamp(up * 5.0, 0.0, 1.0)) * (1.0 - pow(up, 1.35)); float tongue = n2(vec2(x * 2.2 + vSeed.x, up * 3.0 - uT * 4.2)); float d = body - abs(x) - (tongue * 0.55) * up; float a = smoothstep(0.0, 0.32, d); if (a < 0.01) discard;
vec3 c = mix(vec3(1.0, 0.20, 0.02), vec3(1.0, 0.56, 0.08), smoothstep(0.05, 0.4, d)); c = mix(c, vec3(1.0, 0.82, 0.34), smoothstep(0.42, 0.95, d)); c = mix(vec3(0.12, 0.25, 0.85), c, smoothstep(0.0, 0.16, up)); a *= 0.8; gl_FragColor = vec4(c * a * mix(0.92, 1.25, uNight), a * 0.72); 
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });
/** Steam shows in the cold only; the smoke of a grill is greyer and shows all year. */
export const steam = (many = false, smoke = false) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uT: uni.uT, uNight: uni.uNight, uSeason: uni.uSeason },
    vertexShader: `attribute vec4 seat; ${from(many)} uniform float uT; uniform vec4 uSeason; varying vec2 vUv; varying float vLife; varying float vSeed; ${noise}
void main() { ${rooted(many)} ${facing} float life = fract(uT * ${many ? "0.3" : "0.11"} + seat.z), size = 0.7 + life * 2.2; vUv = vec2(position.x + 0.5, position.y); vLife = life; vSeed = seat.z * 31.0; vec3 p = root + sized * vec3(seat.x * ${many ? "0.35" : "1.9"} + life * life * 1.4, ${many ? "0.0" : "0.35"} + life * 3.3 + (position.y - 0.3) * size, seat.y * ${many ? "0.35" : "1.9"} + life * 0.5); p.xz += side * position.x * size * sized; gl_Position = projectionMatrix * viewMatrix * vec4(${smoke ? "p" : "uSeason.x < 0.02 ? vec3(0.0, -900.0, 0.0) : p"}, 1.0); }`,
    fragmentShader: `uniform float uT; uniform float uNight; uniform vec4 uSeason; varying vec2 vUv; varying float vLife; varying float vSeed; ${noise}
void main() { vec2 p = vUv - 0.5; float n = n2(p * 3.2 + vSeed + uT * 0.12) * 0.6 + n2(p * 7.0 - vSeed - uT * 0.2) * 0.4, a = smoothstep(0.5, 0.08, length(p) + (n - 0.5) * 0.42) * smoothstep(0.0, 0.18, vLife) * (1.0 - vLife) * ${smoke ? "0.62" : "0.34 * smoothstep(0.02, 0.3, uSeason.x)"}; if (a < 0.004) discard; gl_FragColor = vec4(mix(${smoke ? "vec3(0.55, 0.55, 0.56), vec3(0.17, 0.14, 0.12)" : "vec3(0.93, 0.95, 0.97), vec3(0.42, 0.34, 0.27)"}, uNight), a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });
export const pool = (many = false) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uT: uni.uT, uNight: uni.uNight },
    vertexShader: many
      ? "attribute vec4 spot; varying vec2 p; void main() { p = uv - 0.5; gl_Position = projectionMatrix * viewMatrix * vec4(spot.xyz + vec3(position.x, 0.0, position.z) * spot.w * 13.0 - vec3(0.0, spot.w * 0.8, 0.0), 1.0); }"
      : "varying vec2 p; void main() { p = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uT; uniform float uNight; varying vec2 p; ${noise} void main() { float r = length(p) * 2.0, live = 0.82 + 0.3 * n2(vec2(uT * 3.0, 1.0)); gl_FragColor = vec4(vec3(1.0, 0.46, 0.13) * pow(max(0.0, 1.0 - r), 2.2) * uNight * 0.5 * live, 1.0); }`,
  });
/** A fire of a size, standing foot metres above its place; ground is where its light falls, below that place, and only a fire in water steams. */
export const fire = ({ size = 1, foot = 0.76, ground = 0.5, steams = true } = {}) => {
  const all = new THREE.Group(),
    blaze = new THREE.Mesh(quads(13), flames(size, foot)),
    mist = new THREE.Mesh(quads(12), steam()),
    light = new THREE.Mesh(new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2).translate(0, ground, 0), pool());
  blaze.frustumCulled = mist.frustumCulled = false;
  light.renderOrder = 13;
  blaze.renderOrder = 14;
  mist.renderOrder = 15;
  all.add(light, blaze);
  if (steams) all.add(mist);
  return {
    all,
    tend: () => {
      light.visible = uni.uNight.value > 0.03;
      mist.visible = uni.uSeason.value.x > 0.02;
    },
  };
};
