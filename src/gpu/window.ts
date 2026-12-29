import {
  cameraPosition,
  faceDirection,
  float,
  mix,
  normalView,
  normalWorldGeometry,
  positionView,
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

export const revealShade = (shifted: V2, slip: V2, half: F, shop: F, detail: F): F => {
  const { head, sill, left, right, shop: storefront } = window.revealShade,
    side = mix(left, right, step(0, shifted.x)),
    acrossHead = mix(head, sill, step(slip.y, 0)),
    direction = slip.x.abs().div(slip.x.abs().add(slip.y.abs()).max(window.footprint.edgeFloor)),
    mean = mix(acrossHead, mix(left, right, step(0, slip.x)), direction),
    shade = mix(mean, mix(acrossHead, side, step(half, shifted.x.abs())), detail);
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

export const raisedNormal = (height: F): V3 => {
  const dx = positionView.dFdx(),
    dy = positionView.dFdy(),
    across = dy.cross(normalView),
    up = normalView.cross(dx),
    area = dx.dot(across),
    rise = across.mul(height.dFdx()).add(up.mul(height.dFdy())).mul(area.sign().mul(faceDirection));
  return normalView.mul(area.abs().max(window.stone.minProjectedArea)).sub(rise).normalize() as unknown as V3;
};

export interface RoomView {
  high: F;
  up: F;
  luck: F;
  shop: F;
  detail: F;
}

export const covering = (grid: Stone, pane: V2, soft: V2, { luck, shop, detail }: RoomView) => {
  const { room } = window,
    choice = luck.mul(room.salt.cover).fract(),
    curtain = step(1 - room.curtainChance, choice),
    blind = step(choice, room.blindChance),
    drop = luck.mul(room.salt.height).fract().mul(room.dropRange).add(room.dropMin),
    hem = mix(grid.head, grid.sill, drop),
    hanging = smoothstep(hem.sub(soft.y), hem.add(soft.y), pane.y),
    edge = grid.half.mul(room.curtainEdge),
    sides = smoothstep(edge.sub(soft.x), edge.add(soft.x), pane.x.abs()),
    curtains = room.curtainChance * (1 - room.curtainEdge),
    covered = room.blindChance + curtains,
    average = covered * (room.dropMin + room.dropRange / 2),
    blindColour = vec3(...(room.blindColour as [number, number, number])),
    curtainColour = vec3(...(room.curtainColour as [number, number, number])),
    fabric = mix(curtains / covered, curtain, detail);
  return {
    mask: mix(average, hanging.mul(blind.add(curtain.mul(sides))), detail).mul(shop.oneMinus()) as unknown as F,
    colour: mix(blindColour, curtainColour, fabric) as unknown as V3,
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
    dayOn = mix(room.dayChance, step(view.luck.mul(room.salt.day).fract(), room.dayChance), view.detail),
    daylight = mix(dayOn.mul(room.dayLight).add(room.dayAmbient), level.mul(room.storefrontAmbient), view.shop),
    lamplight = vec3(1, 0.62, 0.28).mul(on).mul(room.nightLight);
  return inside.mul(mix(vec3(daylight), lamplight, night)) as unknown as V3;
};

interface Bay extends Stone {
  cells: F;
  each: F;
  wide: F;
  shown: F;
}

export const detailOf = (grid: Bay, foot: V2) => {
  const { footprint } = window,
    width = grid.half.mul(2),
    height = grid.head.sub(grid.sill),
    room = foot.x.div(width.max(footprint.edgeFloor)).max(foot.y.div(height.max(footprint.edgeFloor))),
    cell = foot.x.div(grid.wide).max(foot.y.div(grid.each));
  return {
    thin: smoothstep(footprint.thinStart, footprint.thinEnd, foot.x.max(foot.y)).oneMinus() as unknown as F,
    room: smoothstep(footprint.roomStart, footprint.roomEnd, room).oneMinus() as unknown as F,
    bay: smoothstep(footprint.bayStart, footprint.bayEnd, cell).oneMinus() as unknown as F,
  };
};

export const meanOf = (grid: Bay, slip: V2, sash: ReturnType<typeof sashOf>, glass: F) => {
  const { footprint, sash: profile, storefront, stone } = window,
    width = grid.half.mul(2),
    height = grid.head.sub(grid.sill).max(0),
    corners = step(0.5, grid.top).mul(footprint.archCorner).oneMinus(),
    area = grid.wide.mul(grid.each).max(footprint.edgeFloor),
    opening = width.mul(height).mul(corners).div(area).clamp(0, 1),
    pane = width.sub(slip.x.abs()).max(0).mul(height.sub(slip.y.abs()).max(0)).mul(corners).div(area).clamp(0, 1),
    barsWide = sash.frame.add(sash.muntin.mul(grid.cells.sub(1))).mul(2),
    rail = mix(storefront.bar, profile.rail, sash.fitted).mul(2).mul(glass.oneMinus()),
    barsHigh = sash.frame.mul(2).add(rail),
    bars = width
      .sub(barsWide)
      .max(0)
      .div(width.max(footprint.edgeFloor))
      .mul(height.sub(barsHigh).max(0).div(height.max(footprint.edgeFloor)))
      .oneMinus(),
    edge = width
      .add(2 * stone.overhang)
      .div(area)
      .mul(sash.fitted),
    face = edge.mul(step(grid.top, 0.5).mul(stone.lintel).add(stone.sill));
  return {
    hole: opening.mul(grid.shown),
    pane: pane.mul(grid.shown),
    bars,
    stone: face.mul(grid.shown).clamp(0, 1),
    shadow: edge.mul(stone.shadow).mul(grid.shown).clamp(0, 1),
  };
};

export const roomAverage = vec3(...(window.footprint.roomAverage as [number, number, number]));
