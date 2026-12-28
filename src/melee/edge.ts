import * as THREE from "three";
import type { Node } from "three/webgpu";
import { float, mix, normalWorld, positionWorld, reference, smoothstep, texture, uniform, vec2, vec3 } from "three/tsl";
import { Surface } from "../draw/blocks/surface.ts";
import { FULL, glow as neonGlow, uNeonBox } from "../neon/shader.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
export const EDGE = 2;
const box = uniform(new THREE.Vector4()).onRenderUpdate((_, self) => {
  const b = uNeonBox.value;
  self.value.set(b.x, b.y, b.z, 0);
});
const edgeHue = (): V3 => {
  const at = vec2(positionWorld.x, positionWorld.z.negate()) as unknown as V2,
    q = at.sub(box.xy).mul(box.z) as unknown as V2,
    edge = float(1).sub(smoothstep(0.42, 0.49, q.sub(0.5).abs().x.max(q.sub(0.5).abs().y))) as unknown as F,
    g = (texture(neonGlow, q).level(float(3)) as unknown as V4).rgb as unknown as V3,
    c = g.mul(g).mul(FULL).mul(edge) as unknown as V3,
    cut = c.sub(c.r.min(c.g).min(c.b).mul(0.7)).max(0) as unknown as V3,
    most = cut.r.max(cut.g).max(cut.b) as unknown as F;
  return mix(vec3(0.08, 0.72, 1), cut.div(most.max(1e-4)), smoothstep(0.004, 0.05, most)) as unknown as V3;
};
type Ends = [THREE.Vector3, THREE.Vector3];
export const endsOf = (g: THREE.BufferGeometry, channel: 0 | 1): Ends | null => {
  const at = g.getAttribute("position"),
    uv = g.getAttribute("uv"),
    room = new THREE.Box3(),
    p = new THREE.Vector3();
  for (let k = 0; k < at.count; k += 1)
    if (uv.getComponent(k, channel) > 1.5) room.expandByPoint(p.fromBufferAttribute(at, k));
  if (room.isEmpty()) return null;
  const middle = room.getCenter(new THREE.Vector3()),
    size = room.getSize(p),
    axis = size.y > size.z ? "y" : "z",
    low = middle.clone(),
    high = middle.clone();
  low[axis] = room.min[axis];
  high[axis] = room.max[axis];
  return [low, high];
};
const gleamOf = (from: { value: THREE.Vector3 }, to: { value: THREE.Vector3 }, ink: V3): V3 => {
  const at = positionWorld as unknown as V3,
    n = normalWorld as unknown as V3,
    a = reference("value", "vec3", from) as unknown as V3,
    b = reference("value", "vec3", to) as unknown as V3,
    way = b.sub(a) as unknown as V3,
    along = at.sub(a).dot(way).div(way.dot(way).max(1e-6)).clamp(0, 1) as unknown as F,
    near = a.add(way.mul(along)) as unknown as V3,
    off = near.sub(at) as unknown as V3,
    far = off.length() as unknown as F,
    facing = n.dot(off.div(far.max(0.001))).max(0) as unknown as F;
  return ink.mul(edgeHue()).mul(1.8).mul(far.div(-0.06).exp()).mul(facing.mul(0.6).add(0.4)) as unknown as V3;
};
export const gleams = (skin: THREE.Material, ends: Ends | null): ((place: THREE.Matrix4) => void) => {
  if (!ends || !(skin instanceof Surface)) return () => {};
  const now: Ends = [new THREE.Vector3(), new THREE.Vector3()],
    from = { value: now[0] },
    to = { value: now[1] },
    was = skin.parts;
  Object.assign(skin, {
    parts: () => {
      const parts = was(),
        ink = (parts.pixel ?? parts.tone ?? vec3(1)) as V3,
        gleam = gleamOf(from, to, ink);
      return { ...parts, glow: (parts.glow ? parts.glow.add(gleam) : gleam) as V3 };
    },
  });
  return (place) => {
    now.forEach((v, k) => v.copy(ends[k]).applyMatrix4(place));
  };
};
