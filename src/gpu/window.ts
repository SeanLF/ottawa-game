import { cameraPosition, float, mix, normalWorldGeometry, positionWorld, step, vec2, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";
import window from "./window.json" with { type: "json" };

type F = Node<"float">;
type V2 = Node<"vec2">;

export const viewSlip = (x: F, glass: F): V2 => {
  const n = normalWorldGeometry,
    along = vec3(n.z, 0, n.x.negate()),
    ray = positionWorld.sub(cameraPosition).normalize(),
    way = positionWorld.dFdx().dot(along).mul(x.dFdx()).add(positionWorld.dFdy().dot(along).mul(x.dFdy())).sign(),
    across = vec2(ray.dot(along).mul(way), ray.y).mul(window.recess),
    facing = ray.dot(n).abs().max(window.facingFloor);
  return across.div(facing.max(across.length().div(window.reach))).mul(glass.oneMinus());
};

export const revealShade = (shifted: V2, slip: V2, half: F, shop: F): F => {
  const { head, sill, left, right, shop: storefront } = window.revealShade,
    side = mix(left, right, step(0, shifted.x)),
    acrossHead = mix(head, sill, step(slip.y, 0)),
    shade = mix(acrossHead, side, step(half, shifted.x.abs()));
  return mix(shade, float(storefront), shop) as unknown as F;
};
