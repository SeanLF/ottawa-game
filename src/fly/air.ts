import * as THREE from "three";
import { uni } from "../core/core";
import { purr, rumble } from "../player/feel";
import type { Riding } from "../player/cycle";
import { dust } from "../rides/dust";
import { FULL, type Stage } from "./stage.ts";
import { wind } from "./wind";

const MOTES = 260,
  ROOM = 34,
  RINGS = 0.75,
  AGAIN = 70,
  PURRS = 0.22,
  SLOW = 14,
  TOP = 105;
/** Threads of air that stand still in the world, so that he sees how fast he passes them. Only towards the edge of the picture. */
const threads = (): THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> => {
  const g = new THREE.InstancedBufferGeometry(),
    seeds = new Float32Array(MOTES * 4).map(() => Math.random());
  g.setAttribute("position", new THREE.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0], 3))
    .setIndex([0, 1, 2, 2, 1, 3])
    .setAttribute("seed", new THREE.InstancedBufferAttribute(seeds, 4));
  g.instanceCount = MOTES;
  return new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { way: { value: new THREE.Vector3() }, much: { value: 0 }, uNight: uni.uNight },
      vertexShader: `attribute vec4 seed; uniform vec3 way; uniform float much; varying float vMuch; varying float vSide;
void main() {
  vec3 at = cameraPosition + (fract(seed.xyz - cameraPosition / ${ROOM}.0) - 0.5) * ${ROOM}.0; vec4 a = projectionMatrix * viewMatrix * vec4(at, 1.0), b = projectionMatrix * viewMatrix * vec4(at - way * (0.5 + seed.w), 1.0);
  vMuch = 0.0; vSide = position.y; gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  if (a.w < 0.8 || b.w < 0.8) return;
  vec2 p = a.xy / a.w, q = b.xy / b.w, along = q - p; float wide = projectionMatrix[1][1] / projectionMatrix[0][0], far = length(p * vec2(1.0, 0.8));
  vec2 across = normalize(vec2(-along.y, along.x * wide) + 1e-5) * vec2(1.0 / wide, 1.0) * mix(0.0014, 0.003, seed.w) * min(2.0, 9.0 / a.w);
  vMuch = much * smoothstep(0.38, 0.85, far) * (0.35 + 0.65 * seed.w) * (1.0 - 0.75 * position.x) * smoothstep(0.8, 3.0, a.w);
  vec4 c = position.x < 0.5 ? a : b; gl_Position = vec4(c.xy + across * position.y * c.w, c.zw);
}`,
      fragmentShader:
        "uniform float uNight; varying float vMuch; varying float vSide; void main() { gl_FragColor = vec4(vec3(1.0) * mix(1.0, 0.55, uNight), vMuch * (1.0 - vSide * vSide) * mix(0.8, 0.36, uNight)); }",
    }),
  );
};
/** A ring of mist that he bursts out of: round his way, wider and thinner until it is gone. */
export const mist = (): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> =>
  new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      name: "burst",
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { age: { value: 1 }, uNight: uni.uNight },
      vertexShader:
        "varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform float age, uNight; varying vec2 p;
float lump(float a) { return 0.5 + 0.22 * sin(a * 5.0 + 1.3) + 0.16 * sin(a * 11.0 + 4.0) + 0.12 * sin(a * 23.0); }
void main() { float r = length(p), a = atan(p.y, p.x), band = mix(0.34, 0.16, age), edge = 0.82 + 0.05 * sin(a * 9.0 + age * 3.0); float k = smoothstep(edge - band, edge, r) * (1.0 - smoothstep(edge, edge + 0.13, r)); gl_FragColor = vec4(vec3(0.97, 0.985, 1.0) * mix(1.0, 0.4, uNight), k * lump(a) * smoothstep(0.0, 0.08, age) * pow(1.0 - age, 1.3) * 0.95); }`,
    }),
  );
/** Everything about flying that is not himself: dust under him, threads of air, the ring at full speed, wind and the pad. */
export const air = (scene: THREE.Scene) => {
  const lines = threads(),
    ring = mist(),
    grit = dust(scene, 0xd6d1c7, 3),
    sound = wind(),
    way = new THREE.Vector3(),
    ahead = new THREE.Vector3(0, 0, 1);
  lines.name = "threads of air";
  ring.name = "mist";
  for (const one of [lines, ring]) {
    one.frustumCulled = false;
    one.visible = false;
    one.renderOrder = 20;
    scene.add(one);
  }
  let much = 0,
    clock = 0,
    before: Stage | null = null,
    born = Infinity,
    ready = true,
    next = 0;
  const burst = (x: number, y: number, z: number, hard: number, count: number): void => {
    for (let k = 0; k < count; k += 1) {
      const a = ((k + Math.random() * 0.7) / count) * Math.PI * 2,
        low = k % 3 > 0,
        v = (low ? 5.5 : 2.4) * hard * (0.75 + Math.random() * 0.5),
        c = Math.cos(a),
        s = Math.sin(a);
      grit.throw(
        x + c * 0.35,
        y + s * 0.35,
        z + 0.05,
        c * v,
        s * v,
        (low ? 0.7 : 2.6) * hard * (0.5 + Math.random()),
        0.55 + Math.random() * 0.7,
      );
    }
  };
  return (dt: number, p: Riding & { fly: string | null }): void => {
    const flies = p.fly !== null && !p.falls && (!p.drop || p.drop.act === "falls"),
      rise = p.rise ?? 0,
      speed = flies ? Math.hypot(p.ahead, rise) : 0,
      stage = p.stage ?? null;
    clock += dt;
    much += (Math.min(1, Math.max(0, (speed - SLOW) / (TOP - SLOW))) - much) * (1 - Math.exp(-5 * dt));
    if (stage?.act !== before?.act) {
      if (stage?.act === "off") {
        if (p.z - p.under(p.x, p.y) < 2.5) burst(p.x, p.y, p.under(p.x, p.y), 1, 130);
        sound.off();
        rumble("jump", 0.7, 0.9, 220);
      }
      if (stage?.act === "lands") {
        burst(p.x, p.y, p.under(p.x, p.y), 0.5 + 0.45 * stage.hard, 70 + Math.round(80 * stage.hard));
        sound.lands(stage.hard);
        rumble("landing", stage.hard, 0.6 * stage.hard, 200);
      }
    }
    before = stage;
    grit.step();
    sound.step(much, clock);
    way.set(Math.cos(p.face) * p.ahead, rise, -Math.sin(p.face) * p.ahead);
    if (!way.lengthSq()) way.set(1, 0, 0);
    lines.visible = much > 0.04;
    lines.material.uniforms.much.value = Math.min(1, much * 1.5);
    lines.material.uniforms.way.value.copy(way).multiplyScalar(0.034);
    if (speed < AGAIN) ready = true;
    if (ready && speed > FULL) {
      ready = false;
      born = clock;
      sound.full();
      rumble("wind", 1, 0.8, 340);
    }
    const age = (clock - born) / RINGS;
    ring.visible = age < 1;
    if (ring.visible) {
      way.normalize();
      const wide = 0.9 + 6.2 * (1 - (1 - age) ** 2.2);
      ring.material.uniforms.age.value = age;
      ring.quaternion.setFromUnitVectors(ahead, way);
      ring.scale.setScalar(wide);
      ring.position.set(p.x, p.z + 1, -p.y).addScaledVector(way, 1.2 - 5.5 * age * age);
    }
    next -= dt;
    if (much > 0.12 && next <= 0) {
      next = PURRS;
      purr(0.16 * much * much, 0.05 + 0.3 * much, 260);
    }
  };
};
