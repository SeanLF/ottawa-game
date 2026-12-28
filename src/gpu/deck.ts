import { afresh } from "./sets.ts";
import type * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { attribute, float, mix, smoothstep, step, vec2, vec3 } from "three/tsl";
import { pavingSkin } from "./skins.ts";
import type { World } from "../draw/blocks/weather.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;

const WALK = 2.5,
  KERB = 0.15,
  STONE = vec3(0.4, 0.39, 0.365);

export const walked = (world: World, road: THREE.NodeMaterial, old: F): THREE.NodeMaterial => {
  const m = road as THREE.MeshStandardNodeMaterial,
    rim = attribute<"float">("rim", "float"),
    across = float(WALK).sub(rim).max(0),
    walk = pavingSkin(world, "slab", vec2(attribute<"float">("along", "float"), across.add(1).negate())),
    on = step(rim, WALK).mul(old.oneMinus()),
    kerb = smoothstep(KERB, KERB + 0.01, across)
      .oneMinus()
      .mul(on),
    colour = mix(m.colorNode as unknown as V3, walk.colorNode as unknown as V3, on);
  m.colorNode = mix(colour, STONE.mul(walk.aoNode as unknown as F), kerb.mul(0.7));
  m.roughnessNode = mix(m.roughnessNode as unknown as F, walk.roughnessNode as unknown as F, on);
  m.normalNode = mix(m.normalNode as unknown as V3, walk.normalNode as unknown as V3, on).normalize();
  return afresh(m);
};
