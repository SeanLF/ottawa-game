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
type V3 = Node<"vec3">;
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

export interface RoomView {
  high: F;
  up: F;
  luck: F;
  shop: F;
}

export const covering = (grid: Stone, pane: V2, soft: V2, luck: F, enabled: F) => {
  const { room } = window,
    choice = luck.mul(room.salt.cover).fract(),
    curtain = step(1 - room.curtainChance, choice),
    blind = step(choice, room.blindChance),
    drop = luck.mul(room.salt.height).fract().mul(room.dropRange).add(room.dropMin),
    hem = mix(grid.head, grid.sill, drop),
    hanging = smoothstep(hem.sub(soft.y), hem.add(soft.y), pane.y),
    edge = grid.half.mul(room.curtainEdge),
    sides = smoothstep(edge.sub(soft.x), edge.add(soft.x), pane.x.abs());
  return {
    mask: hanging.mul(blind.add(curtain.mul(sides))).mul(enabled) as unknown as F,
    colour: mix(
      vec3(...(room.blindColour as [number, number, number])),
      vec3(...(room.curtainColour as [number, number, number])),
      curtain,
    ) as unknown as V3,
  };
};

export const roomFinish = ({ luck, shop }: RoomView, at: F, depth: F) => {
  const { room } = window,
    wall = mix(
      vec3(...(room.paintLow as [number, number, number])),
      vec3(...(room.paintHigh as [number, number, number])),
      luck,
    ),
    across = at.div(room.lampSpacing).add(luck.mul(room.salt.lamp).fract()).fract().sub(0.5).mul(room.lampSpacing),
    lamp = smoothstep(
      room.lampRadius,
      room.lampRadius + room.lampSoftness,
      vec2(across, depth.sub(room.lampDepth)).length(),
    ).oneMinus(),
    ceiling = vec3(0.42, 0.4, 0.36).add(
      vec3(...(room.ceilingLamp as [number, number, number]))
        .mul(lamp)
        .mul(room.lampStrength),
    );
  return { wall, ceiling: mix(ceiling, vec3(0.42, 0.4, 0.36), shop) };
};

export const windowLight = (inside: V3, night: F, level: F, on: F, view: RoomView): V3 => {
  const { room } = window,
    dayOn = step(view.luck.mul(room.salt.day).fract(), room.dayChance),
    daylight = mix(dayOn.mul(room.dayLight).add(room.dayAmbient), level.mul(room.storefrontAmbient), view.shop),
    lamplight = vec3(1, 0.62, 0.28).mul(on).mul(room.nightLight);
  return inside.mul(mix(vec3(daylight), lamplight, night)) as unknown as V3;
};
