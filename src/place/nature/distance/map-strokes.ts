import { attribute, float, max, mix, modelWorldMatrix, step, texture, uniform, varying, vec2, vec4 } from "three/tsl";
import type { Node } from "three/webgpu";
import * as THREE from "three/webgpu";
import { MARGIN, UNIT } from "./far-tiles.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V4 = Node<"vec4">;
export const OLDER = 4;
export const frame = uniform(new THREE.Vector3(0, 0, 1)),
  range = uniform(1),
  then = uniform(0);
const clip = (at: V2): V4 => {
  const p = at.sub(frame.xy).div(frame.z);
  return vec4(p.x, p.y.negate(), 0, 1);
};
const laid = (at: V2): V2 => modelWorldMatrix.mul(vec4(at, 0, 1)).xy;
const corner = attribute<"vec2">("position", "vec2");
const plain = (vertexNode: V4, fragmentNode: V4, most: boolean): THREE.NodeMaterial =>
  Object.assign(new THREE.NodeMaterial(), {
    vertexNode,
    fragmentNode,
    depthTest: false,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
    ...(most
      ? {
          transparent: true,
          blending: THREE.CustomBlending,
          blendEquation: THREE.MaxEquation,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneFactor,
        }
      : { blending: THREE.NoBlending }),
  });
const on = (kind: F): V4 => {
  const older = step(3.5, kind),
    k = kind.sub(older.mul(OLDER)),
    is = (n: number): F => step(n - 0.5, k).mul(step(k, n + 0.5)),
    share = mix(mix(then.oneMinus(), 1, is(3)), then, older);
  return vec4(is(0), is(1), is(2), is(3)).mul(share);
};
export const stroke = (): THREE.NodeMaterial => {
  const line = attribute<"vec4">("line", "vec4"),
    kind = attribute<"vec2">("kind", "vec2"),
    half = kind.x.div(40),
    a = laid(line.xy),
    b = laid(line.zw),
    v = b.sub(a),
    long = v.length(),
    way = long.greaterThan(0.001).select(v.div(max(long, 0.001)), vec2(1, 0)),
    r = half.add(range),
    at = mix(a, b, step(0, corner.x))
      .add(way.mul(corner.x).mul(r))
      .add(vec2(way.y.negate(), way.x).mul(corner.y).mul(r)),
    ends = varying(vec4(a, v)),
    p = varying(at).sub(ends.xy),
    t = p
      .dot(ends.zw)
      .div(max(ends.zw.dot(ends.zw), 0.0001))
      .clamp(0, 1),
    inside = varying(half)
      .sub(p.sub(ends.zw.mul(t)).length())
      .div(range.mul(2))
      .add(0.5)
      .clamp(0, 1);
  return plain(clip(at), on(varying(kind.y)).mul(inside), true);
};
export const full = (): THREE.NodeMaterial =>
  plain(clip(laid(corner)), on(varying(attribute<"vec2">("kind", "vec2").x)), true);
export const cover = (): THREE.NodeMaterial =>
  plain(clip(laid(corner)), varying(attribute<"vec4">("tone", "vec4")), false);
export const dot = (): THREE.NodeMaterial => {
  const tree = attribute<"vec4">("tree", "vec4"),
    at = laid(tree.xy).add(corner.mul(max(3, range.mul(0.26))));
  return plain(clip(at), vec4(varying(tree.z.mul(0.0012).add(0.5)), 0, 0, 0), true);
};
const sheet = (from: V2, side: number): V4 => clip(laid(from.mul(side).add(MARGIN).mul(UNIT)));
export const wood = (crowns: Uint8Array, side: number): { made: THREE.NodeMaterial; map: THREE.DataTexture } => {
  const n = Math.sqrt(crowns.length),
    map = Object.assign(new THREE.DataTexture(crowns, n, n, THREE.RedFormat), {
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      generateMipmaps: true,
      needsUpdate: true,
    }),
    at = corner.mul(0.5).add(0.5),
    high = texture(map, varying(at)).r.mul(25.5),
    seen = step(1.2, high).mul(high.mul(0.012).add(0.5));
  return { made: plain(sheet(at, side), vec4(seen, 0, 0, 0), true), map };
};
export const wipe = (): THREE.NodeMaterial => plain(sheet(corner.mul(0.5).add(0.5), 2048), vec4(float(0)), false);
