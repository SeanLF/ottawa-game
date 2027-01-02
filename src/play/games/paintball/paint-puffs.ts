import { attribute, float, length, mix, uv, varying, vec2 } from "three/tsl";
import * as THREE from "three/webgpu";
import { pieces } from "../../../base/drawing/shader-nodes/billboard.ts";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";

const COUNT = 96,
  LASTS = 0.55;
export const puffs = (scene: THREE.Scene) => {
  const from = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 3), 3),
    goes = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 3), 3),
    tone = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 3), 3),
    born = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 2).fill(-9), 2),
    g = pieces(COUNT, { orig: from, goes, tone, born }),
    at = attribute<"vec3">("orig", "vec3"),
    drift = attribute<"vec3">("goes", "vec3"),
    dye = attribute<"vec3">("tone", "vec3"),
    span = attribute<"vec2">("born", "vec2"),
    age = now.time.sub(span.x).div(LASTS),
    slow = float(1).sub(age.mul(-4).exp()),
    alive = age.greaterThanEqual(0).and(age.lessThanEqual(1)),
    place = at.add(drift.mul(slow)),
    wide = span.y.mul(slow.add(0.35)),
    material = new THREE.SpriteNodeMaterial(),
    r = length(uv().sub(0.5)).mul(2),
    shape = float(1).sub(r.mul(r));
  Object.assign(material, {
    transparent: true,
    depthWrite: false,
    fog: false,
    positionNode: place,
    scaleNode: vec2(wide),
    colorNode: varying(dye).mul(mix(float(1), float(0.3), now.night)),
    opacityNode: varying(age.oneMinus().pow(2).mul(0.75)).mul(shape),
    maskNode: varying(alive.select(float(1), float(0)))
      .greaterThan(0.5)
      .and(r.lessThan(1)),
  });
  const cloud = new THREE.Mesh(g, material);
  Object.assign(cloud, { frustumCulled: false, renderOrder: 19, visible: false });
  let next = 0,
    last = -9;
  scene.add(cloud);
  return {
    burst: (
      x: number,
      y: number,
      z: number,
      [r, green, b]: readonly [number, number, number],
      many: number,
      wide: number,
    ): void => {
      last = now.time.value;
      for (let k = 0; k < many; k += 1) {
        const a = Math.random() * Math.PI * 2,
          out = wide * (0.4 + Math.random());
        from.setXYZ(next, x, z, -y);
        goes.setXYZ(next, Math.cos(a) * out, (Math.random() * 1.1 + 0.1) * wide, Math.sin(a) * out);
        tone.setXYZ(next, r, green, b);
        born.setXY(next, last, wide * (0.5 + Math.random() * 0.6));
        next = (next + 1) % COUNT;
      }
      for (const a of [from, goes, tone, born]) a.needsUpdate = true;
    },
    step: (): void => {
      cloud.visible = now.time.value - last < LASTS;
    },
    stow: (): void => {
      scene.remove(cloud);
      g.dispose();
      material.dispose();
    },
  };
};
