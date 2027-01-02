import {
  atan,
  attribute,
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  float,
  length,
  min,
  mix,
  normalize,
  positionGeometry,
  sin,
  smoothstep,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import * as THREE from "three/webgpu";
import { now } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import type { Riding } from "../player/bike-rider.ts";
import { purr, rumble } from "../player/haptics.ts";
import { dust } from "../rides/dust.ts";
import { FULL, type Stage } from "./landing-stages.ts";
import { wind } from "./wind-sound.ts";

const MOTES = 260,
  ROOM = 34,
  RINGS = 0.75,
  AGAIN = 70,
  PURRS = 0.22,
  SLOW = 14,
  TOP = 105;
const threads = () => {
  const way = uniform(new THREE.Vector3()),
    much = uniform(0),
    g = new THREE.InstancedBufferGeometry(),
    seeds = new Float32Array(MOTES * 4).map(() => Math.random());
  g.setAttribute("position", new THREE.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0], 3))
    .setIndex([0, 1, 2, 2, 1, 3])
    .setAttribute("seed", new THREE.InstancedBufferAttribute(seeds, 4));
  g.instanceCount = MOTES;
  const seed = attribute<"vec4">("seed", "vec4"),
    pos = positionGeometry,
    at = cameraPosition.add(seed.xyz.sub(cameraPosition.div(ROOM)).fract().sub(0.5).mul(ROOM)),
    a = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(at, 1))),
    b = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(at.sub(way.mul(float(0.5).add(seed.w))), 1))),
    p = a.xy.div(a.w),
    q = b.xy.div(b.w),
    along = q.sub(p),
    wide = cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.div(cameraProjectionMatrix.mul(vec4(1, 0, 0, 0)).x),
    far = length(p.mul(vec2(1, 0.8))),
    across = normalize(vec2(along.y.negate(), along.x.mul(wide)).add(1e-5))
      .mul(vec2(float(1).div(wide), 1))
      .mul(mix(0.0014, 0.003, seed.w))
      .mul(min(2, float(9).div(a.w))),
    valid = a.w.greaterThanEqual(0.8).and(b.w.greaterThanEqual(0.8)),
    shown = much
      .mul(smoothstep(0.38, 0.85, far))
      .mul(seed.w.mul(0.65).add(0.35))
      .mul(float(1).sub(pos.x.mul(0.75)))
      .mul(smoothstep(0.8, 3.0, a.w)),
    side = varying(pos.y),
    lit = varying(valid.select(shown, float(0))),
    c = pos.x.lessThan(0.5).select(a, b),
    clip = valid.select(vec4(c.xy.add(across.mul(pos.y).mul(c.w)), c.zw), vec4(0, 0, 2, 1)),
    material = new THREE.NodeMaterial();
  Object.assign(material, {
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    vertexNode: clip,
    colorNode: vec4(
      vec3(1).mul(mix(float(1), float(0.55), now.night)),
      lit.mul(float(1).sub(side.mul(side))).mul(mix(float(0.8), float(0.36), now.night)),
    ),
  });
  const mesh = new THREE.Mesh(g, material);
  return { mesh, way, much };
};
const mist = () => {
  const age = uniform(1),
    p = varying(positionGeometry.xy),
    r = length(p),
    a = atan(p.y, p.x),
    band = mix(0.34, 0.16, age),
    edge = float(0.82).add(sin(a.mul(9).add(age.mul(3))).mul(0.05)),
    k = smoothstep(edge.sub(band), edge, r).mul(smoothstep(edge, edge.add(0.13), r).oneMinus()),
    lump = float(0.5)
      .add(sin(a.mul(5).add(1.3)).mul(0.22))
      .add(sin(a.mul(11).add(4)).mul(0.16))
      .add(sin(a.mul(23)).mul(0.12)),
    material = new THREE.MeshBasicNodeMaterial();
  Object.assign(material, {
    name: "burst",
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    fog: false,
    colorNode: vec3(0.97, 0.985, 1).mul(mix(float(1), float(0.4), now.night)),
    opacityNode: k
      .mul(lump)
      .mul(smoothstep(0, 0.08, age))
      .mul(age.oneMinus().pow(1.3))
      .mul(0.95),
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  return { mesh, age };
};
export const air = (scene: THREE.Scene) => {
  const lines = threads(),
    ring = mist(),
    grit = dust(scene, 0xd6d1c7, 3),
    sound = wind(),
    way = new THREE.Vector3(),
    ahead = new THREE.Vector3(0, 0, 1);
  lines.mesh.name = "threads of air";
  ring.mesh.name = "mist";
  for (const one of [lines.mesh, ring.mesh]) {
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
    lines.mesh.visible = much > 0.04;
    lines.much.value = Math.min(1, much * 1.5);
    lines.way.value.copy(way).multiplyScalar(0.034);
    if (speed < AGAIN) ready = true;
    if (ready && speed > FULL) {
      ready = false;
      born = clock;
      sound.full();
      rumble("wind", 1, 0.8, 340);
    }
    const age = (clock - born) / RINGS;
    ring.mesh.visible = age < 1;
    if (ring.mesh.visible) {
      way.normalize();
      const wide = 0.9 + 6.2 * (1 - (1 - age) ** 2.2);
      ring.age.value = age;
      ring.mesh.quaternion.setFromUnitVectors(ahead, way);
      ring.mesh.scale.setScalar(wide);
      ring.mesh.position.set(p.x, p.z + 1, -p.y).addScaledVector(way, 1.2 - 5.5 * age * age);
    }
    next -= dt;
    if (much > 0.12 && next <= 0) {
      next = PURRS;
      purr(0.16 * much * much, 0.05 + 0.3 * much, 260);
    }
  };
};
