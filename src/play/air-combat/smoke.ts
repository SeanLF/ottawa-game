import { attribute, mix, modelViewMatrix, smoothstep, step, texture, uv, varying, vec2, vec3, vec4 } from "three/tsl";
import * as THREE from "three/webgpu";
import { sineNode } from "../../base/core/hash-noise.ts";
import { pieces } from "../../base/drawing/shader-nodes/billboard.ts";
import { now } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import { clouds } from "../../base/drawing/shader-nodes/masks.ts";
import type { Point } from "./combat-rules.ts";

export interface Puff {
  size: number;
  grows: number;
  lasts: number;
  tone: 0 | 1 | 2;
}
const MOST = 1400;
export const smoke = (scene: THREE.Scene) => {
  const born = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4),
    look = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  for (let k = 0; k < MOST; k += 1) born.setW(k, -1e4);
  for (let k = 0; k < MOST; k += 1) look.setXYZW(k, 1, 0, 1, 0);
  const geometry = pieces(MOST, { born, look }),
    b = attribute<"vec4">("born", "vec4"),
    l = attribute<"vec4">("look", "vec4"),
    age = now.time.sub(b.w).div(l.z),
    alive = step(0, age).mul(step(1, age).oneMinus()),
    seed = sineNode(b.xyz.dot(vec3(12.9898, 78.233, 37.719))),
    part = varying(vec2(step(0.5, seed), step(0.5, seed.mul(7).fract()))),
    place = vec3(b.x, b.y.add(l.w.mul(age).mul(1.5)), b.z),
    far = modelViewMatrix.mul(vec4(place, 1)).xyz.length(),
    size = l.x.add(l.y.mul(age.max(0).sqrt())).max(far.mul(0.0012)),
    material = new THREE.SpriteNodeMaterial();
  material.positionNode = place;
  material.scaleNode = size.mul(alive);
  material.rotationNode = seed.mul(6.2832);
  const fAge = varying(age),
    tone = varying(l.w),
    fire = step(1.5, tone),
    dark = step(0.5, tone).mul(fire.oneMinus()),
    grey = mix(mix(vec3(0.93), vec3(0.2), dark), vec3(0.09), now.night.mul(0.85)),
    hot = mix(vec3(1, 0.86, 0.5), vec3(0.95, 0.32, 0.08), smoothstep(0, 0.6, fAge)),
    cloud = texture(clouds(), uv().add(part).mul(0.5)).r;
  material.colorNode = mix(grey, hot, fire);
  material.opacityNode = cloud
    .mul(fAge.max(0).oneMinus().pow(1.4))
    .mul(mix(0.75, 1, fire))
    .mul(varying(alive));
  Object.assign(material, { transparent: true, depthWrite: false, fog: false, blending: THREE.NormalBlending });
  const mesh = new THREE.Mesh(geometry, material);
  Object.assign(mesh, { frustumCulled: false, renderOrder: 9.6, name: "smoke in the air", visible: false });
  scene.add(mesh);
  let next = 0,
    until = -Infinity,
    fresh = false;
  return {
    puff: (at: Point, { size, grows, lasts, tone }: Puff): void => {
      const t = now.time.value;
      born.setXYZW(next, at.x, at.z, -at.y, t);
      look.setXYZW(next, size, grows, lasts, tone);
      next = (next + 1) % MOST;
      until = Math.max(until, t + lasts);
      fresh = true;
    },
    step: (): void => {
      mesh.visible = now.time.value < until;
      if (fresh) {
        born.needsUpdate = look.needsUpdate = true;
        fresh = false;
      }
    },
  };
};
