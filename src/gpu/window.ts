import {
  cameraPosition,
  float,
  mix,
  normalWorldGeometry,
  positionWorld,
  smoothstep,
  step,
  vec2,
  vec3,
} from "three/tsl";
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

interface Sash {
  x: F;
  y: F;
  sill: F;
  head: F;
  sells: F;
}

export const sashOf = ({ x, y, sill, head, sells }: Sash, slip: V2, soft: V2, glass: F) => {
  const { sash, storefront, recess } = window,
    fitted = glass.max(sells).oneMinus(),
    middle = mix(sill, head, mix(sash.meeting, storefront.meeting, sells)),
    upper = slip.mul(float(1).sub(fitted.mul(sash.upperRise / recess))),
    railY = y.add(upper.y),
    raised = smoothstep(middle.sub(soft.y), middle.add(soft.y), railY),
    pane = vec2(x, y).add(mix(slip, upper, raised)),
    railWidth = mix(storefront.bar, sash.rail, fitted),
    rail = smoothstep(railWidth.sub(soft.y), railWidth.add(soft.y), railY.sub(middle).abs()).oneMinus(),
    bar = rail.mul(glass.oneMinus());
  return {
    pane,
    bar,
    fitted: fitted as unknown as F,
    frame: mix(storefront.bar, sash.frame, fitted) as unknown as F,
    muntin: mix(storefront.bar, sash.muntin, fitted) as unknown as F,
  };
};

interface Stone {
  x: F;
  y: F;
  half: F;
  sill: F;
  head: F;
  top: F;
}

const pulse = (from: F, to: F, at: F, soft: F): F =>
  smoothstep(from.sub(soft), from.add(soft), at).mul(
    smoothstep(to.sub(soft), to.add(soft), at).oneMinus(),
  ) as unknown as F;

export const stoneOf = ({ x, y, half, sill, head, top }: Stone, soft: V2, fitted: F) => {
  const { stone } = window,
    across = smoothstep(half.add(stone.overhang).sub(soft.x), half.add(stone.overhang).add(soft.x), x.abs())
      .oneMinus()
      .mul(fitted),
    lintel = pulse(head, head.add(stone.lintel) as unknown as F, y, soft.y as unknown as F).mul(step(top, 0.5)),
    lower = sill.sub(stone.sill) as unknown as F,
    ledge = pulse(lower, sill, y, soft.y as unknown as F),
    shadow = pulse(lower.sub(stone.shadow) as unknown as F, lower, y, soft.y as unknown as F).mul(across),
    face = lintel.max(ledge).mul(across) as unknown as F;
  return { face, shadow, height: face.mul(stone.projection) as unknown as F };
};
