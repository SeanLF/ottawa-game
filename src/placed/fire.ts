import * as THREE from "three";
import type { Node } from "three/webgpu";
import { float, hash, instanceIndex, mix, smoothstep, step, vec2, vec3 } from "three/tsl";
import { uni } from "../core/core";
import { billboard, pieces } from "../draw/blocks/billboard.ts";
import { now } from "../draw/blocks/now.ts";

export const TONGUES = 3;
const PUFFS = 12;
const noise =
  "float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }";
export const flames = (root: Node<"vec3">, size: Node<"float">) => {
  const k = instanceIndex.mod(TONGUES),
    inner = step(0.5, float(k)).mul(step(float(k), 1.5)),
    aside = step(1.5, float(k)),
    live = now.time.mul(7).add(hash(instanceIndex).mul(40)).sin().mul(0.1).add(1),
    tall = size.mul(1.5).mul(live).mul(inner.mul(-0.38).add(1)).mul(aside.mul(-0.25).add(1)),
    wide = size.mul(0.95).mul(inner.mul(-0.42).add(1)).mul(aside.mul(-0.3).add(1));
  return billboard("flame", {
    place: root.add(vec3(aside.mul(size).mul(0.18), tall.mul(0.42), inner.mul(size).mul(0.04))),
    size: vec2(wide, tall),
    tint: mix(vec3(1), vec3(1.1, 2.4, 5), inner),
  });
};
export const smoke = (name: "hearth-steam" | "hearth-smoke", root: Node<"vec3">, size: Node<"float">, many = false) => {
  const seed = hash(instanceIndex.add(211)),
    life = now.time
      .mul(many ? 0.3 : 0.11)
      .add(seed)
      .fract(),
    spread = many ? 0.35 : 1.9,
    drift = vec3(
      hash(instanceIndex).sub(0.5).mul(spread).add(life.mul(life).mul(1.4)),
      life.mul(3.3).add(many ? 0.2 : 0.55),
      hash(instanceIndex.add(97)).sub(0.5).mul(spread).add(life.mul(0.5)),
    );
  return billboard(name, {
    place: root.add(drift.mul(size)),
    size: life.mul(2.2).add(0.7).mul(size),
    turn: seed.mul(31).add(life),
    shows: smoothstep(0, 0.18, life)
      .mul(life.oneMinus())
      .mul(name === "hearth-steam" ? smoothstep(0.02, 0.3, now.snow) : float(1)),
  });
};
const sheet = (count: number, look: ReturnType<typeof billboard>): THREE.Mesh => {
  const mesh = new THREE.Mesh(pieces(count));
  Object.assign(mesh, look);
  return mesh;
};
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
export const fire = ({ size = 1, foot = 0.76, ground = 0.5, steams = true } = {}) => {
  const all = new THREE.Group(),
    blaze = sheet(TONGUES, flames(vec3(0, foot, 0), float(size))),
    mist = sheet(PUFFS, smoke("hearth-steam", vec3(0), float(1))),
    light = new THREE.Mesh(new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2).translate(0, ground, 0), pool());
  light.renderOrder = 13;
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
