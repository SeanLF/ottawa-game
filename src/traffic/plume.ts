import * as THREE from "three";
import { float, hash, instanceIndex, mix, smoothstep, step, vec3 } from "three/tsl";
import { billboard, pieces, sources } from "../draw/blocks/billboard.ts";
import { now } from "../draw/blocks/now.ts";
import { type Jet, lifeOf, REST } from "./jet.ts";
export type { Jet } from "./jet.ts";

const EACH = 48;
export const plume = (scene: THREE.Scene, most = 12) => {
  const root = sources(most, EACH),
    way = sources(most, EACH),
    drift = sources(most, EACH),
    k = instanceIndex.mod(EACH),
    a = hash(k),
    b = hash(k.add(1009)),
    d = hash(k.add(3001)),
    lasts = drift.at.y,
    t = now.time.div(lasts).add(a).fract(),
    s = t.mul(lasts),
    fume = step(0.5, way.at.w),
    side = vec3(b.sub(0.5), d.sub(0.5), hash(k.add(4001)).sub(0.5)),
    push = vec3(drift.at.x, 0, drift.at.z),
    fast = way.at.xyz.length(),
    go = way.at.xyz.mul(b.mul(0.26).add(0.82)).add(side.mul(fast.mul(0.1).add(0.22))),
    fall = float(7.4),
    high = root.at.y.sub(root.at.w).max(0),
    lands = go.y.add(go.y.mul(go.y).add(fall.mul(high).mul(2)).max(0).sqrt()).div(fall),
    flown = s.min(lands),
    lying = s.sub(flown),
    u = flown.div(lands.max(0.05)),
    thrown = root.at.xyz
      .add(go.mul(flown))
      .sub(vec3(0, fall.mul(flown).mul(flown).mul(0.5), 0))
      .sub(push.mul(lying)),
    wide = fast.mul(0.15).add(0.3).mul(u).mul(d.mul(0.8).add(0.6)).add(0.13),
    risen = root.at.xyz
      .add(vec3(0, s.mul(0.75).add(s.mul(s).mul(0.12)), 0))
      .sub(push.mul(s).mul(0.85))
      .add(side.mul(t.mul(0.5).add(0.05))),
    size = mix(wide, t.mul(d.mul(0.5).add(0.7)).add(0.18), fume),
    place = mix(thrown.add(vec3(0, wide.mul(0.22), 0)), risen, fume),
    sprayed = smoothstep(0, 0.05, u)
      .mul(smoothstep(0, REST, lying).oneMinus())
      .mul(u.mul(-0.68).add(1))
      .mul(0.72),
    fumed = smoothstep(0, 0.08, t).mul(t.oneMinus().pow(2)).mul(0.55);
  const mesh = new THREE.Mesh(pieces(0));
  Object.assign(
    mesh,
    billboard("plume", {
      place,
      size,
      turn: a.mul(Math.PI * 2).add(d.sub(0.5).mul(2.4).mul(t)),
      tint: mix(vec3(1), vec3(0.72), fume),
      shows: mix(sprayed, fumed, fume).mul(drift.at.w),
    }),
    { visible: false, name: "plume" },
  );
  const at = new THREE.Vector3(),
    to = new THREE.Vector3(),
    upward = new THREE.Vector3(0, 1, 0);
  scene.add(mesh);
  let count = 0;
  return {
    begin: (): void => {
      count = 0;
    },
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
      root.rows[count].set(at.x, at.y, at.z, floor);
      way.rows[count].set(to.x, to.y, to.z, jet.fume ? 1 : 0);
      drift.rows[count].set(vx, lifeOf(jet), -vy, strength);
      count += 1;
    },
    end: (): void => {
      mesh.geometry.instanceCount = count * EACH;
      mesh.visible = count > 0;
    },
  };
};
