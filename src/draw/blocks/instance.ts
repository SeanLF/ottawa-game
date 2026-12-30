import type { Node } from "three/webgpu";
import { referenceAttribute, varying, vec3, vec4 } from "three/tsl";

type V3 = Node<"vec3">;
const across = (x: number, y: number, z: number, w: number): V3 =>
  (referenceAttribute("instanceMatrix", "mat4") as unknown as { mul: (v: Node<"vec4">) => Node<"vec4"> }).mul(
    vec4(x, y, z, w),
  ).xyz as unknown as V3;
export const standsAt = (): V3 => varying(across(0, 0, 0, 1)) as unknown as V3;
export const stretch = (): V3 =>
  varying(vec3(across(1, 0, 0, 0).length(), across(0, 1, 0, 0).length(), across(0, 0, 1, 0).length())) as unknown as V3;
