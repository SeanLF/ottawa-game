import { chanceNode } from "../core/chance.ts";
import type { Node } from "three/webgpu";
import { attribute, mix, positionGeometry, smoothstep, varying, vec3 } from "three/tsl";

export const crowned = (): Node<"vec3"> => {
  const inside = positionGeometry
      .sub(vec3(0, 0.62, 0))
      .mul(vec3(1.7, 2.2, 1.7))
      .length(),
    other = chanceNode(attribute<"vec4">("tree", "vec4").yx.add(5)),
    hue = mix(vec3(0.84, 0.94, 1.02), vec3(1.14, 1.06, 0.86), other);
  return varying(hue.mul(mix(0.52, 1.04, smoothstep(0.25, 1, inside)))) as unknown as Node<"vec3">;
};
