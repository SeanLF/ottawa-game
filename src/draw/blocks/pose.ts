import type * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  attribute,
  float,
  int,
  ivec2,
  mix,
  normalGeometry,
  positionGeometry,
  textureLoad,
  vec3,
  vec4,
} from "three/tsl";
import type { Placed } from "./surface.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
export type Bones = (at: Node<"ivec2">) => V4;
export const bonesIn =
  (poses: THREE.Texture | THREE.TextureNode): Bones =>
  (at) =>
    textureLoad(poses as THREE.TextureNode, at) as unknown as V4;
const boned = (bones: Bones, bone: F, line: F, v: V4): V3 => {
  const o = ivec2(int(bone.add(0.5)).mul(3), int(line.add(0.5))),
    at = (k: number) => bones(o.add(ivec2(k, 0)) as unknown as Node<"ivec2">).dot(v);
  return vec3(at(0), at(1), at(2));
};
const posedBy = (bones: Bones, line: F, v: V4): V3 => {
  const joints = attribute<"vec4">("joints", "vec4"),
    shares = attribute<"vec4">("shares", "vec4");
  return boned(bones, joints.x, line, v)
    .mul(shares.x)
    .add(boned(bones, joints.y, line, v).mul(shares.y))
    .add(boned(bones, joints.z, line, v).mul(shares.z)) as unknown as V3;
};
export const acted = (
  bones: Bones,
  { first, count, frame, rest = positionGeometry }: { first: F; count: F; frame: F; rest?: V3 },
): Placed => {
  const i = frame.floor(),
    part = frame.sub(i),
    one = first.add(i.mod(count)).toVar(),
    two = first.add(i.add(1).mod(count)).toVar(),
    of = (v: V4) => mix(posedBy(bones, one, v), posedBy(bones, two, v), part) as unknown as V3;
  return { at: of(vec4(rest, 1)), up: of(vec4(normalGeometry, float(0))) };
};
