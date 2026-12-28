import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  attribute,
  cameraPosition,
  float,
  max,
  min,
  mix,
  normalView,
  normalWorldGeometry,
  positionWorld,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import table from "./facade.json";
import { Stuff } from "./light";
import * as shapes from "./shapes";
import { painted, stoneSkin, type World } from "./skins";

type F = Node<"float">;
type V3 = Node<"vec3">;
type Row = (typeof table.kinds)[number];
type Skin = keyof typeof table.tones;

const SKINS: readonly Skin[] = ["brick", "stone", "panel", "concrete"],
  DEEP = { room: 4, shop: 7 },
  CROWN = 0.7,
  BAR = 0.035;
type Quad = Node<"vec4">;
const same = (code: F, k: number): F => step(code.sub(k).abs(), 0.5) as unknown as F,
  sum = (all: F[]): F => all.reduce((a, b) => a.add(b) as unknown as F, float(0) as unknown as F),
  box = (from: F | number, to: F | number, x: F, soft: F): F => {
    const a = typeof from === "number" ? float(from) : from,
      b = typeof to === "number" ? float(to) : to;
    return smoothstep(a.sub(soft), a.add(soft), x).mul(
      smoothstep(b.sub(soft), b.add(soft), x).oneMinus(),
    ) as unknown as F;
  };

const isSkin = (skin: Skin) => (row: Row) => Number(row.skin === skin);
const traitsOf = () => {
  const who = attribute<"vec4">("who", "vec4"),
    how = varying(attribute<"vec4">("how", "vec4")),
    own = who.y.add(0.001).fract().mul(10),
    code = own.add(0.5).floor() as unknown as F,
    raw = (value: (row: Row) => number): F =>
      sum(table.kinds.map((row, k) => same(code, k).mul(value(row)) as unknown as F)),
    pack = (...values: ((row: Row) => number)[]): Quad =>
      varying(vec4(...(values.map(raw) as [F, F, F, F]))) as unknown as Quad,
    spans = pack(
      (r) => r.first,
      (r) => r.storey,
      (r) => r.bay[0],
      (r) => r.bay[1],
    ),
    hole4 = pack(
      (r) => r.side,
      (r) => r.half,
      (r) => r.sill,
      (r) => r.head,
    ),
    parts = pack(
      (r) => r.deep,
      (r) => r.cells,
      (r) => SKINS.indexOf(r.skin as Skin),
      (r) => r.shop + 2 * r.rail,
    ),
    skins = SKINS.map((_, k) => same(parts.z, k)),
    rails = step(1.5, parts.w),
    shops = parts.w.sub(rails.mul(2)),
    seed = who.x,
    toss = (k: number): F => shapes.chance(vec2(seed.mul(0.137), k)),
    luck = varying(
      vec4(toss(3), toss(5), attribute<"vec2">("foot", "vec2").x, step(0.1, own.sub(code))),
    ) as unknown as Quad,
    [one, two, foot, dwelt] = [luck.x, luck.y, luck.z, luck.w];
  return { who, how, raw, toss, spans, hole4, parts, skins, rails, shops, one, two, foot, dwelt };
};
type Traits = ReturnType<typeof traitsOf>;
const gridOf = ({ how, spans, shops, one, foot, dwelt }: Traits) => {
  const x = how.x,
    long = how.y.max(0.1),
    top = how.z,
    y = how.w,
    soft = vec2(x.fwidth(), y.fwidth()).add(0.004),
    wide1 = max(soft.x, soft.y),
    near = smoothstep(0.35, 1.3, wide1).oneMinus(),
    close = smoothstep(0.05, 0.16, wide1).oneMinus();
  const first = min(spans.x, top.sub(0.5).max(2.5)),
    rest = top.sub(first).sub(CROWN),
    asked = spans.y,
    storey = rest.greaterThan(2).select(rest.div(rest.div(asked).add(0.5).floor().max(1)), asked),
    ground = min(spans.x, top.sub(foot).sub(0.5).max(2.5)),
    line = foot.add(ground),
    low = step(y, line),
    sells = low.mul(shops).mul(dwelt.oneMinus()),
    aim = mix(mix(spans.z, spans.w, one), float(4.6), sells),
    wide = long.div(long.div(aim).add(0.5).floor().max(1)),
    bay = x.div(wide).floor(),
    a = x.sub(bay.mul(wide)),
    level = mix(y.sub(first).div(storey).floor().add(1), float(0), low),
    b = mix(y.sub(first).sub(level.sub(1).mul(storey)), y.sub(foot), low),
    tall = mix(storey, ground, low),
    crown = step(top.sub(CROWN), y);
  return {
    x,
    long,
    top,
    y,
    soft,
    near,
    close,
    first,
    rest,
    storey,
    line,
    low,
    sells,
    wide,
    bay,
    a,
    level,
    b,
    tall,
    crown,
  };
};
type Grid = ReturnType<typeof gridOf>;
const windowOf = (
  { hole4, parts, rails, foot }: Traits,
  { long, y, soft, close, first, rest, storey, line, low, sells, wide, a, level, b, tall, crown }: Grid,
) => {
  const half = hole4.y,
    fixed = step(0.1, half),
    left = mix(mix(wide.mul(hole4.x), wide.mul(0.5).sub(half), fixed), float(0.22), sells),
    right = wide.sub(left),
    sill = mix(hole4.z, float(0.45), sells),
    head = mix(tall.sub(hole4.w), min(tall.sub(1.05), 3), sells),
    deep = mix(parts.x, float(0.22), sells),
    shown = step(1.7, long)
      .mul(step(left.add(0.3), right))
      .mul(crown.oneMinus())
      .mul(max(low, step(1.6, rest)))
      .mul(max(low, step(line.sub(0.8), first.add(level.sub(1).mul(storey)))))
      .mul(step(foot, -50).mul(step(y, first)).oneMinus());
  const n = normalWorldGeometry,
    ray = positionWorld.sub(cameraPosition).normalize(),
    into = ray.dot(n).abs().max(0.14),
    side = ray.x.mul(n.z).sub(ray.z.mul(n.x)),
    up = ray.y,
    slip = vec2(side, up).div(into).mul(deep),
    gx = a.add(slip.x),
    gy = b.add(slip.y),
    hole = box(left, right, a, soft.x)
      .mul(box(sill, head, b, soft.y))
      .mul(shown),
    pane = hole.mul(box(left, right, gx, soft.x)).mul(box(sill, head, gy, soft.y)),
    cells = mix(parts.y, float(3), sells),
    cell = right.sub(left).div(cells),
    cx = gx.sub(left).div(cell).fract().mul(cell),
    middle = sill.add(head).mul(0.5),
    rail = box(middle.sub(0.03), middle.add(0.03), gy, soft.y)
      .mul(rails)
      .mul(sells.oneMinus())
      .add(box(head.sub(0.62), head.sub(0.56), gy, soft.y).mul(sells)),
    bar = box(BAR, cell.sub(BAR), cx, soft.x)
      .mul(box(sill.add(0.05), head.sub(0.05), gy, soft.y))
      .oneMinus()
      .max(rail)
      .mul(pane)
      .mul(close),
    clear = pane.mul(bar.oneMinus());
  return { fixed, left, right, sill, head, shown, into, side, up, gx, gy, hole, pane, bar, clear };
};
type Hole = ReturnType<typeof windowOf>;
const roomOf = (
  world: World,
  { skins, one, two }: Traits,
  { sells, wide, bay, level, tall }: Grid,
  { into, side, up, gx, gy, sill, head }: Hole,
): V3 => {
  const chance = shapes.chance(vec2(bay.add(one.mul(61)), level.add(two.mul(37)))),
    away = mix(float(DEEP.room), float(DEEP.shop), sells),
    toBack = away.div(into),
    toSide = side.greaterThan(0).select(wide.sub(gx), gx).max(0).div(side.abs().max(0.001)),
    toEnd = up.greaterThan(0).select(tall.sub(0.15).sub(gy), gy).max(0).div(up.abs().max(0.001)),
    far = min(toBack, min(toSide, toEnd)),
    seenX = gx.add(side.mul(far)),
    seenZ = far.mul(into),
    seenY = gy.add(up.mul(far)),
    along = far.equal(toSide).select(seenZ, seenX),
    shelf = shapes.chance(
      vec2(along.mul(1.8).floor().add(bay), seenY.mul(1.6).floor().add(level.mul(3))).add(one.mul(97)),
    ),
    furnished = step(0.55, shelf).mul(step(seenY, 2.2)),
    plaster = mix(vec3(0.2, 0.18, 0.155), vec3(0.4, 0.36, 0.3), chance),
    wares = mix(vec3(0.2, 0.12, 0.08), vec3(0.5, 0.42, 0.3), shelf.mul(7.3).fract()),
    lamp = box(0.35, 0.65, seenX.div(1.4).fract() as unknown as F, float(0.06) as unknown as F).mul(
      box(0.2, 0.8, seenZ.div(1.6).fract() as unknown as F, float(0.06) as unknown as F),
    ),
    lit = max(step(0.55, chance), sells.mul(step(0.25, chance))),
    room = far
      .equal(toEnd)
      .select(
        up.greaterThan(0).select(plaster.mul(0.8).add(vec3(1, 0.92, 0.78).mul(lamp).mul(lit)), plaster.mul(0.45)),
        mix(plaster, wares, furnished),
      )
      .mul(seenZ.mul(-0.16).exp()),
    drop = head.sub(head.sub(sill).mul(chance.mul(7).fract().mul(0.6).add(0.2))),
    curtain = step(0.42, chance)
      .mul(sells.oneMinus())
      .mul(skins[2].oneMinus())
      .mul(smoothstep(drop, drop.add(0.02), gy)),
    dressed = mix(room, vec3(0.44, 0.42, 0.37), curtain),
    light = mix(vec3(0.16), mix(vec3(0.012), vec3(1.15, 0.78, 0.45), lit), world.night);
  return dressed.mul(light) as unknown as V3;
};
const coatOf = (world: World, unpacked: (packed: F, power: number) => V3, { who, raw, toss, skins }: Traits) => {
  const tossed = toss(3).mul(4.999).floor() as unknown as F,
    wooden = step(
      toss(5),
      raw((r) => r.boards),
    ).mul(raw((r) => Number(r.boards > 0))),
    toneOf = (skin: Skin): V3 =>
      table.tones[skin].reduce<V3>(
        (all, c, k) => all.add(vec3(...(c as [number, number, number])).mul(same(tossed, k))) as unknown as V3,
        vec3(0) as unknown as V3,
      ),
    solid = SKINS.reduce<V3>(
      (all, skin) => all.add(toneOf(skin).mul(raw(isSkin(skin)))) as unknown as V3,
      vec3(0) as unknown as V3,
    ),
    dye = unpacked(who.w.negate().sub(1).max(0) as unknown as F, 2.2),
    ink = varying(vec4(mix(mix(solid, toneOf("boards"), wooden), dye, step(who.w, -0.5)), wooden)) as unknown as Quad,
    tone = ink.xyz as unknown as V3,
    timber = ink.w,
    brick = stoneSkin(world, "brick", tone, 0.85) as THREE.MeshStandardNodeMaterial,
    boards = stoneSkin(world, "wood", tone, 0.8) as THREE.MeshStandardNodeMaterial,
    smooth = painted(world, tone, 0.8),
    every = <T extends V3 | F>(b1: unknown, w1: unknown, s1: unknown): T =>
      mix(s1 as V3, mix(b1 as V3, w1 as V3, timber), skins[0]) as unknown as T;
  return {
    colour: every<V3>(brick.colorNode, boards.colorNode, smooth.colorNode),
    normal: every<V3>(brick.normalNode, boards.normalNode, smooth.normalNode),
    rough: every<F>(brick.roughnessNode, boards.roughnessNode, smooth.roughnessNode),
    shade: every<F>(brick.aoNode, boards.aoNode, float(1)),
  };
};
const wallOf = (
  colour: V3,
  { skins, two }: Traits,
  { x, top, y, soft, near, close, sells, a, b, tall, crown }: Grid,
  { fixed, left, right, sill, head, shown }: Hole,
) => {
  const [masonry, stone, panel, concrete] = skins,
    rows = y.div(0.38),
    ashlar = vec2(x.div(0.85).add(rows.floor().mod(2).mul(0.5)), rows),
    joint = box(0.02, 0.98, ashlar.x.fract() as unknown as F, soft.x)
      .mul(box(0.04, 0.96, ashlar.y.fract() as unknown as F, soft.y.mul(2) as unknown as F))
      .oneMinus()
      .mul(stone)
      .mul(close),
    block = shapes.chance(ashlar.floor()).mul(0.3).mul(near).add(0.85),
    seams = box(0.02, tall.sub(0.02), b, soft.y).oneMinus().mul(concrete).mul(close),
    frame = box(left.sub(0.12), right.add(0.12), a, soft.x)
      .mul(box(head, head.add(0.22), b, soft.y).add(box(sill.sub(0.12), sill, b, soft.y)))
      .mul(shown)
      .mul(sells.oneMinus())
      .mul(masonry),
    band = crown.mul(fixed.mul(masonry).oneMinus()).mul(panel.oneMinus()),
    groove = box(top.sub(0.7), top.sub(0.6), y, soft.y)
      .mul(0.45)
      .add(box(top.sub(0.12), top.sub(0.06), y, soft.y).mul(0.3)),
    pale = vec3(0.45, 0.41, 0.35),
    plinth = step(b, sill).mul(sells),
    trim = mix(mix(vec3(0.09, 0.1, 0.1), vec3(0.4, 0.37, 0.31), step(0.5, two)), vec3(0.62, 0.61, 0.57), fixed),
    bare = colour.mul(mix(float(1), block, stone).mul(joint.mul(0.4).oneMinus()).mul(seams.mul(0.4).oneMinus())),
    edged = mix(mix(bare, pale, frame.mul(0.8)), pale.mul(groove.oneMinus()), band.mul(0.7)),
    stood = mix(edged, vec3(0.34, 0.32, 0.29).mul(two.mul(0.3).add(0.6)), plinth.mul(0.8));
  return { wall: stood, trim };
};
export const facade = (world: World, unpacked: (packed: F, power: number) => V3): THREE.MeshStandardNodeMaterial => {
  const traits = traitsOf(),
    grid = gridOf(traits),
    seen = windowOf(traits, grid),
    coat = coatOf(world, unpacked, traits),
    { hole, pane, bar, clear } = seen,
    { wall, trim } = wallOf(coat.colour, traits, grid, seen),
    walled = wall.mul(hole.sub(pane).clamp(0, 1).mul(0.5).oneMinus()),
    flat = max(hole, bar),
    m = new Stuff({ side: THREE.DoubleSide });
  m.colorNode = mix(mix(walled, vec3(0.012), pane), trim, bar);
  m.normalNode = mix(coat.normal, normalView, flat).normalize();
  m.roughnessNode = mix(coat.rough, float(0.06), clear);
  m.aoNode = mix(coat.shade, float(1), flat);
  m.emissiveNode = roomOf(world, traits, grid, seen).mul(clear);
  m.positionNode = shapes.lifted();
  return m;
};
