import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  attribute,
  exp,
  float,
  positionWorld,
  smoothstep,
  step,
  texture,
  uniform,
  varying,
  vec2,
  vec4,
} from "three/tsl";
import { now } from "../draw/blocks/now.ts";
import { LATE, uRoads, uRoadsAt } from "../core/swept.ts";
import rules from "./winter.json" with { type: "json" };

type F = Node<"float">;
const { greys } = rules.streets;
const middle = uniform(new THREE.Vector4()).onRenderUpdate((_, self) => self.value.copy(uRoadsAt.value));
export const strip = (blend: boolean): THREE.NodeMaterial => {
  const m = new THREE.NodeMaterial(),
    at = attribute<"vec2">("position", "vec2").sub(middle.xy).mul(middle.z).mul(2);
  Object.assign(m, {
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: blend ? THREE.CustomBlending : THREE.NoBlending,
    blendEquation: THREE.MaxEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
  });
  m.vertexNode = vec4(at, 0, 1);
  m.fragmentNode = varying(attribute<"vec4">("say", "vec4"));
  return m;
};
export const cleared = (): { bare: F; fresh: F } => {
  const at = vec2(positionWorld.x, positionWorld.z.negate()).sub(middle.xy).mul(middle.z),
    within = step(at.x.abs().max(at.y.abs()), 0.49).mul(step(1e-6, middle.z)),
    said = texture(uRoads.value, vec2(at.x.add(0.5), at.y.oneMinus().sub(0.5))).onRenderUpdate(
      () => uRoads.value,
    ) as unknown as Node<"vec4">,
    age = now.time.sub(middle.w).sub(said.b).add(LATE).max(0),
    fresh = exp(age.div(-greys)).mul(1.04).min(1).mul(step(1.5, said.b)).mul(within),
    heated = smoothstep(1, 2, said.g),
    worn = said.a.sub(said.a.div(4).floor().mul(4)).sub(2).clamp(0, 1),
    wheels = smoothstep(0.05, 0.2, said.r.fract().sub(0.5).abs().sub(0.27).abs())
      .oneMinus()
      .mul(step(3.6, said.r))
      .mul(worn)
      .mul(0.85);
  return {
    bare: heated.max(wheels).mul(within).max(fresh) as unknown as F,
    fresh: float(fresh) as unknown as F,
  };
};
