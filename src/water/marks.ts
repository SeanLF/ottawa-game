import * as THREE from "three";
import { uni } from "../core/core";
import { type Jet, plume } from "../traffic/plume";
import raw from "./marks.json" with { type: "json" };
import { type Ring, ringAt, ringsOf, riseOf, type Splash, wakeOf } from "./splash.ts";

const { most, spray } = raw,
  OVER = 0.035,
  FAR = 220,
  SPRAYS = 8,
  /** Water flies up to every side and a little outward. */ WAYS = [
    [1, 0],
    [-0.5, 0.87],
    [-0.5, -0.87],
  ] as const;
/** Rings and wakes on every water, in one draw, and the spray over a splash. */
export const marks = (scene: THREE.Scene) => {
  const flat = new THREE.InstancedBufferGeometry(),
    sheet = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    make = (): THREE.InstancedBufferAttribute =>
      new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage),
    at = make(),
    how = make();
  flat.index = sheet.index;
  flat.setAttribute("position", sheet.attributes.position).setAttribute("at", at).setAttribute("how", how);
  const mesh = new THREE.Mesh(
      flat,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        uniforms: { uT: uni.uT, uNight: uni.uNight },
        vertexShader: `attribute vec4 at; attribute vec4 how; varying vec2 on; varying vec2 big; varying float seen;
void main() {
  vec2 size = abs(how.xy); float c = cos(at.w), s = sin(at.w); vec2 q = position.xz * size; big = vec2(how.y < 0.0 ? 1.0 : 0.0, size.x); seen = how.z;
  if (how.y < 0.0) q.x -= size.x * 0.5;
  on = position.xz * 2.0; vec3 p = vec3(at.x + c * q.x + s * q.y, at.y, at.z - s * q.x + c * q.y); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`,
        fragmentShader: `uniform float uT; uniform float uNight; varying vec2 on; varying vec2 big; varying float seen;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  float a;
  if (big.x > 0.5) {
    float back = (1.0 - on.x) * 0.5, side = abs(on.y), arm = back * 0.92 + 0.03, thin = 0.025 + 0.05 * back, ripples = 0.25 + 1.1 * noise(vec2(back * big.y * 2.6 + side * 6.0, side * big.y * 1.4 - uT * 0.7));
    float crest = exp(-pow((side - arm) / thin, 2.0)) * ripples, churn = exp(-pow(side / (0.10 + 0.10 * back), 2.0)) * noise(vec2(back * big.y * 1.6 + uT * 0.8, on.y * 7.0)) * (1.0 - back);
    a = (crest * 0.6 + churn * 0.35) * smoothstep(0.0, 0.05, back) * pow(1.0 - back, 1.3);
  } else {
    float far = length(on), width = clamp(0.32 / big.y, 0.05, 0.34), crest = exp(-pow((far - 0.8) / width, 2.0)), inner = 0.45 * exp(-pow((far - 0.8 + width * 2.6) / width, 2.0));
    a = (crest + inner) * (0.75 + 0.25 * noise(on * big.y * 1.4)) * step(far, 1.0) * 0.55;
  }
  a *= seen; if (a < 0.004) discard;
  gl_FragColor = vec4(mix(vec3(0.86, 0.92, 0.94), vec3(0.20, 0.24, 0.31), uNight), a);
#include <colorspace_fragment>
}`,
      }),
    ),
    jets = plume(scene, SPRAYS * WAYS.length),
    place = new THREE.Matrix4(),
    rings: Ring[] = [],
    up: (Splash & { from: number })[] = [];
  Object.assign(mesh, { frustumCulled: false, visible: false, renderOrder: 13, name: "marks on the water" });
  scene.add(mesh);
  let count = 0;
  const lay = (x: number, y: number, z: number, face: number, long: number, wide: number, seen: number): void => {
    if (count >= most) return;
    at.setXYZW(count, x, z + OVER, -y, face);
    how.setXYZW(count, long, wide, seen, 0);
    count += 1;
  };
  return {
    splash: (s: Splash): void => {
      const now = uni.uT.value;
      rings.push(...ringsOf(s, now));
      if (rings.length > most / 2) rings.splice(0, rings.length - most / 2);
      if (riseOf(s) > 0.8) {
        up.push({ ...s, from: now });
        if (up.length > SPRAYS) up.shift();
      }
    },
    /** A boat drives there, `long` metres from bow to stern. To be told in every frame, before `step`. */
    wake: (x: number, y: number, z: number, face: number, pace: number, long: number): void => {
      const w = wakeOf(Math.abs(pace), long);
      if (!w) return;
      const way = pace < 0 ? face + Math.PI : face;
      lay(
        x + Math.cos(way) * long * 0.5,
        y + Math.sin(way) * long * 0.5,
        z,
        way,
        w.long,
        -w.wide,
        Math.min(1, 0.14 + Math.abs(pace) * 0.16),
      );
    },
    step: (eye: { x: number; y: number }): void => {
      const now = uni.uT.value;
      for (let k = rings.length - 1; k >= 0; k -= 1) {
        const r = rings[k],
          on = ringAt(r, now);
        if (!on) {
          if (now > r.from) rings.splice(k, 1);
          continue;
        }
        if (Math.hypot(r.x - eye.x, r.y - eye.y) < FAR) lay(r.x, r.y, r.z, 0, on.wide * 2, on.wide * 2, on.seen);
      }
      jets.begin();
      for (let k = up.length - 1; k >= 0; k -= 1) {
        const s = up[k],
          age = (now - s.from) / (spray.lasts + 0.5);
        if (age >= 1) {
          up.splice(k, 1);
          continue;
        }
        const rise = riseOf(s),
          out = s.size * spray.wide;
        place.makeTranslation(s.x, s.z, -s.y);
        for (const [i, j] of WAYS) {
          const jet: Jet = { at: [i * out, 0.05, j * out], to: [i * rise * 0.38, rise, j * rise * 0.38] };
          jets.put(place, jet, (1 - age) * Math.min(1, rise / 3), s.z, 0, 0);
        }
      }
      jets.end();
      flat.instanceCount = count;
      mesh.visible = count > 0;
      if (count) at.needsUpdate = how.needsUpdate = true;
      count = 0;
    },
    now: (): { rings: number; sprays: number } => ({ rings: rings.length, sprays: up.length }),
  };
};
