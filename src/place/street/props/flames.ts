import * as THREE from "three";
import { float, hash, instanceIndex, mix, smoothstep, step, uv, vec2, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";
import { uni } from "../../../base/core/runtime-globals.ts";
import { billboard, pieces } from "../../../base/drawing/shader-nodes/billboard.ts";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";

export const TONGUES = 5;
const PUFFS = 12;
export const flames = (root: Node<"vec3">, size: Node<"float">) => {
  const k = float(instanceIndex.mod(TONGUES)),
    turn = k.mul(2.4),
    aside = step(0.5, k),
    live = now.time.mul(7).add(hash(instanceIndex).mul(40)).sin().mul(0.1).add(1),
    tall = size
      .mul(1.35)
      .mul(live)
      .mul(aside.mul(k.mul(0.07).add(0.2)).oneMinus()),
    wide = size.mul(0.62).mul(aside.mul(-0.25).add(1));
  const look = billboard("flame", {
    place: root.add(
      vec3(turn.cos().mul(aside).mul(size).mul(0.2), tall.mul(0.42), turn.sin().mul(aside).mul(size).mul(0.2)),
    ),
    size: vec2(wide, tall),
  });
  const body = look.material.opacityNode as Node<"float">,
    hot = smoothstep(0.25, 0.95, body.mul(uv().y.oneMinus().mul(0.7).add(0.45)));
  look.material.colorNode = mix(vec3(1.5, 0.16, 0.012), mix(vec3(2.6, 0.75, 0.07), vec3(3.4, 2.1, 0.6), hot), hot);
  return look;
};
export const smoke = (name: "hearth-steam" | "hearth-smoke", root: Node<"vec3">, size: Node<"float">, many = false) => {
  const seed = hash(instanceIndex.add(211)),
    life = now.time
      .mul(many ? 0.3 : 0.11)
      .add(seed)
      .fract(),
    spread = 0.35,
    drift = vec3(
      hash(instanceIndex).sub(0.5).mul(spread).add(life.mul(life).mul(1.4)),
      life.mul(3.3).add(many ? 0.2 : 1.5),
      hash(instanceIndex.add(97)).sub(0.5).mul(spread).add(life.mul(0.5)),
    );
  return billboard(name, {
    place: root.add(drift.mul(size)),
    size: life.mul(1.5).add(0.3).mul(size),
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
export const EMBER = { colour: 0xff8a3c, power: 34, reach: 11 } as const;
export const flicker = (now: number, seed = 0): number =>
  0.86 + 0.09 * Math.sin(now * 9 + seed) * Math.sin(now * 5.3 + seed * 1.7) + 0.05 * Math.sin(now * 23 + seed);
export const fire = ({ size = 1, foot = 0.76, steams = true } = {}) => {
  const all = new THREE.Group(),
    blaze = sheet(TONGUES, flames(vec3(0, foot, 0), float(size))),
    mist = sheet(PUFFS, smoke("hearth-steam", vec3(0), float(1))),
    light = new THREE.PointLight(EMBER.colour, 0, EMBER.reach * size, 2);
  light.position.y = foot + 0.6 * size;
  all.add(light, blaze);
  if (steams) all.add(mist);
  return {
    all,
    tend: () => {
      light.intensity = EMBER.power * size * size * uni.uNight.value * flicker(uni.uT.value, all.position.x);
      light.visible = light.intensity > 0.5;
      mist.visible = uni.uSeason.value.x > 0.02;
    },
  };
};
