import { dreamAt, settled } from "../draw/blocks/dream.ts";
import { FLATS, LIVED_TOWERS, LUCK } from "../houses/lot.ts";
import { chanceNode } from "../core/chance.ts";
import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { attribute, float, max, min, mix, smoothstep, step, uniformArray, varying, vec2, vec3, vec4 } from "three/tsl";
import { lights, shut } from "../draw/blocks/now.ts";
import { CHOICE, CITY, FINISHES, finishOf, rowOf, ROWS_IN_ALL, single, STEPS, STYLES, TONES } from "./part.ts";

import { covering, detailOf, meanOf, revealShade, type RoomView, sashOf, stoneOf, viewSlip } from "./window.ts";

import type { Ledges } from "./wear.ts";
import window from "./window.json" with { type: "json" };

type F = Node<"float">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
type Table = ReturnType<typeof table>;

const NEVER = 99,
  SIDE = 0.1,
  TALLEST = 999,
  TOPS = { flat: 0, round: 1, pointed: 2 },
  CROWN = 0.6,
  SHOP = { every: 4.6, half: 2.05, sill: 0.35, under: 1 },
  TOSSES = 5;
const table = (pick: (id: number) => readonly [number, number, number, number], many = ROWS_IN_ALL) =>
  uniformArray(
    Array.from({ length: many }, (_, id) => new THREE.Vector4(...pick(id))),
    "vec4",
  );
const rowAt = (from: Table, id: Node<"int">): V4 => from.element(id) as unknown as V4;
const spans = table((id) => {
  const row = rowOf(id);
  return row ? [row.every, row.storey ?? TALLEST, row.half, row.share] : [1, 1, 0, 0];
});
const holes = table((id) => {
  const row = rowOf(id);
  return row ? [row.sill, row.head, TOPS[row.top ?? "flat"], row.cells] : [0, 0, 0, 1];
});
const extras = table((id) => {
  const row = rowOf(id);
  return [FINISHES.indexOf(finishOf(id)), row?.trim ?? 0, row?.glass ?? 0, row ? (single(row) ? 2 : 1) : 0];
});
const reliefs = table((id) => {
  const row = rowOf(id);
  return [row?.fin ?? 0, row?.spandrel ?? 0, row?.band ?? 0, (row?.first ?? 0) + (row?.shop ? 100 : 0)];
});
const tones = table((k) => [...(TONES[k] as [number, number, number]), 1], TONES.length);
const box = (from: F, to: F, x: F, soft: F): F =>
  smoothstep(from.sub(soft), from.add(soft), x).mul(
    smoothstep(to.sub(soft), to.add(soft), x).oneMinus(),
  ) as unknown as F;

export interface Wall {
  id: Node<"int">;
  at: V4;
  long: F;
  tone: V3;
  dwelt: F;
  sort: F;
  home: F;
  seed: F;
}
export interface Openings {
  finish: F;
  tone: V3;
  hole: F;
  pane: F;
  bar: F;
  trim: F;
  panel: F;
  shade: F;
  reveal: F;
  stone: ReturnType<typeof stoneOf>;
  cover: ReturnType<typeof covering>;
  interior: RoomView;
  frame: V3;
  lit: F;
  shop: F;
  own: F;
  ledges: Ledges;
}
export const partWall = (): Wall => {
  const ink = attribute<"vec4">("color", "vec4"),
    { x, y, z, w } = attribute<"vec4">("_wall", "vec4");
  return {
    id: ink.a
      .mul(STEPS * STYLES)
      .add(0.5)
      .toInt(),
    at: vec4(x, y, 0, w),
    long: z,
    tone: ink.rgb as unknown as V3,
    dwelt: float(1),
    sort: float(0),
    home: float(1),
    seed: float(0),
  };
};
export const cityWall = (unpacked: (packed: F, power: number) => V3): Wall => {
  const who = attribute<"vec4">("who", "vec4"),
    how = attribute<"vec4">("how", "vec4"),
    foot = attribute<"vec2">("foot", "vec2"),
    dream = dreamAt(attribute<"vec2">("mid", "vec2")),
    own = who.y.add(0.001).fract().mul(10),
    code = own.add(0.5).floor(),
    toss = (k: number): F => chanceNode(vec2(who.x.mul(0.137), k)),
    id = float(CITY)
      .add(code.mul(CHOICE))
      .add(
        toss(5)
          .mul(CHOICE - 0.01)
          .floor(),
      )
      .toInt(),
    dye = tones.element(
      (extras.element(id) as unknown as V4).x
        .mul(TOSSES)
        .add(
          toss(3)
            .mul(TOSSES - 0.01)
            .floor(),
        )
        .toInt(),
    ) as unknown as V4;
  return {
    id,
    at: vec4(how.x, settled(how.w as unknown as F, dream), foot.x, settled(how.z as unknown as F, dream)),
    long: how.y,
    tone: mix(dye.rgb, unpacked(who.w.negate().sub(1).max(0) as unknown as F, 2.2), step(who.w, -0.5)) as unknown as V3,
    dwelt: step(0.1, own.sub(code)) as unknown as F,
    sort: foot.y.add(0.005).fract().mul(16).floor() as unknown as F,
    seed: who.x as unknown as F,
    home: livedIn(code, how.z.abs() as unknown as F, who.x.mul(LUCK).fract() as unknown as F),
  };
};
const HOUSE = 1,
  GLASS = 2,
  ROWS = 4;
const livedIn = (code: F, high: F, luck: F): F => {
  const low = step(high, FLATS).max(step(luck, LIVED_TOWERS)),
    glass = step(code.sub(GLASS).abs(), 0.5),
    flats = step(code, ROWS + 0.5).mul(glass.oneMinus());
  return step(code.sub(HOUSE).abs(), 0.5).max(flats.mul(low)) as unknown as F;
};
export const LEFT_ON = 0.12;
const STEPS_OPEN = 63,
  hours = ({ sort, home }: Wall): F => {
    const open = smoothstep(-0.04, 0.04, shut.element(sort.clamp(0, 11).toInt()) as unknown as F),
      share = lights.element(home.clamp(0, 1).toInt()) as unknown as F;
    return open.mul(STEPS_OPEN).round().add(share.clamp(0.01, 0.99)) as unknown as F;
  };
const plan = (wall: Wall) => {
  const { id, at, long, tone, dwelt, seed } = wall;
  const span = rowAt(spans, id),
    extra = rowAt(extras, id),
    relief = rowAt(reliefs, id),
    high = at.w.abs(),
    told = high.div(1000).add(0.0001).floor(),
    top = high.mod(1000),
    glass = extra.z,
    shop = step(99.5, relief.w).mul(dwelt.oneMinus()),
    first = min(relief.w.mod(100), top.sub(0.5).max(0)),
    crown = step(0.1, relief.w).mul(CROWN).add(glass.oneMinus().mul(0.4)),
    split = (every: F | number): F => long.div(max(1, long.div(every).add(0.4).floor())) as unknown as F,
    wide = split(span.x as unknown as F),
    room = top.sub(first).sub(crown).max(0.1),
    counted = max(1, room.div(span.y).add(0.4).floor()),
    floors = told.greaterThan(0.5).select(told, counted),
    each = room.div(floors),
    half = min(span.z, wide.mul(span.w)),
    fits = step(2, top).mul(step(min(half, 1).mul(2).add(0.4), long)),
    open = step(1.5, extra.w).max(step(0.5, extra.w).mul(step(0.01, at.w)).mul(fits)),
    size = varying(vec4(wide, each, half, floors)),
    settings = varying(vec3(id.toFloat(), open, crown)),
    low = varying(vec4(first, split(SHOP.every), shop, top)),
    part = settings.x.round().toInt(),
    hole = rowAt(holes, part),
    surface = rowAt(extras, part),
    masonry = rowAt(reliefs, part);
  return {
    at: varying(vec4(at.xyz, seed)),
    size,
    gap: vec4(hole.x.mul(size.y), hole.y.mul(size.y), hole.zw),
    more: vec4(surface.xyz, settings.y),
    raised: vec4(masonry.xyz, settings.z),
    low,
    tone: varying(vec4(tone, hours(wall))),
  };
};
const shapeOf = (x: F, y: F, half: F, head: F, top: F): F => {
  const steep = step(1.5, top).mul(0.72),
    rise = steep.add(1),
    spring = head.sub(steep.mul(0.78).add(1).mul(half)),
    arc = vec2(x.abs().add(steep.mul(half)), y.sub(spring).max(0))
      .length()
      .sub(rise.mul(half));
  return mix(max(x.abs().sub(half), y.sub(head)), arc, step(0.5, top)) as unknown as F;
};
const gridOf = ({ at, size, gap, more, raised, low }: ReturnType<typeof plan>) => {
  const first = low.x,
    line = at.z.add(first),
    ground = step(at.y, line).mul(step(0.1, first)),
    sells = ground.mul(low.z),
    each = mix(size.y, first.max(1), ground),
    wide = mix(size.x, low.y, sells),
    bay = at.x.div(wide).floor(),
    x = at.x.sub(bay.add(0.5).mul(wide)) as unknown as F,
    up = at.y.sub(first),
    level = mix(up.div(size.y).floor(), float(-1), ground),
    y = mix(up.sub(level.mul(size.y)), at.y.sub(at.z), ground) as unknown as F,
    half = mix(size.z, min(SHOP.half, wide.mul(0.44)), sells) as unknown as F,
    sill = mix(mix(gap.x, first.mul(0.28), ground), float(SHOP.sill), sells) as unknown as F,
    head = mix(mix(gap.y, first.mul(0.78), ground), first.sub(SHOP.under), sells) as unknown as F,
    above = max(ground, step(line.sub(0.8), first.add(level.mul(size.y)))),
    shown = more.w
      .mul(max(ground, step(0, up)))
      .mul(step(level.add(0.5), size.w))
      .mul(above) as unknown as F;
  return {
    x,
    y,
    half,
    sill,
    head,
    shown,
    bay,
    level,
    each,
    wide,
    sells,
    top: gap.z.mul(sells.oneMinus()) as unknown as F,
    cells: mix(gap.w, float(3), sells) as unknown as F,
    under: low.w.sub(at.y) as unknown as F,
    raised,
  };
};
type Grid = ReturnType<typeof gridOf>;
const reliefOf = ({ x, y, half, each, wide, sells, under, raised, shown }: Grid, soft: Node<"vec2">) => {
  const [fin, spandrel, band, crown] = [raised.x, raised.y, raised.z, raised.w],
    beside = wide.mul(0.5).sub(x.abs()),
    lifted = each.sub(y),
    edge = (size: F, away: F, blur: F): F =>
      step(0.01, size).mul(smoothstep(size.sub(blur), size.add(blur), away).oneMinus()) as unknown as F,
    post = edge(fin as unknown as F, beside as unknown as F, soft.x as unknown as F).mul(sells.oneMinus()),
    ledge = edge(band as unknown as F, lifted as unknown as F, soft.y as unknown as F),
    cornice = edge(crown.mul(step(0.5, crown)) as unknown as F, under, soft.y as unknown as F),
    dark = (size: F, away: F, reach: number): F =>
      step(0.01, size).mul(smoothstep(0, reach, away.sub(size)).oneMinus()) as unknown as F,
    shade = float(1)
      .sub(dark(band as unknown as F, lifted as unknown as F, 0.45).mul(0.4))
      .sub(dark(fin as unknown as F, beside as unknown as F, 0.3).mul(0.3))
      .sub(dark(crown.mul(step(0.5, crown)) as unknown as F, under, 0.6).mul(0.35))
      .max(0.35),
    proud = max(max(post, ledge), cornice),
    panel = spandrel
      .mul(smoothstep(half.sub(soft.x), half.add(soft.x), x.abs()).oneMinus())
      .mul(proud.oneMinus())
      .mul(shown);
  return { proud, panel, shade: mix(shade, float(1), proud) };
};
export const openings = (wall: Wall): Openings => {
  const laid = plan(wall),
    { at, more, tone } = laid,
    glass = more.z as unknown as F,
    grid = gridOf(laid),
    { x, y, half, sill, head, top, cells, shown, bay, level, each, wide, sells } = grid,
    foot = vec2(at.x.fwidth(), at.y.fwidth()),
    soft = foot.add(window.footprint.edgeFloor),
    wider = max(soft.x, soft.y) as unknown as F,
    slip = viewSlip(at.x as unknown as F, glass),
    { proud, panel, shade } = reliefOf(grid, soft),
    sash = sashOf(grid, slip, soft, glass),
    detail = detailOf(grid, foot),
    mean = meanOf(grid, slip, sash, glass),
    stone = stoneOf(grid, soft, sash.fitted.mul(shown).mul(proud.oneMinus()) as unknown as F);
  const inside = (u: F, v: F, grown: F | number): F =>
      smoothstep(wider.negate(), wider, shapeOf(u, v, half, head, top).sub(grown))
        .oneMinus()
        .mul(smoothstep(sill.sub(grown).sub(soft.y), sill.sub(grown).add(soft.y), v)) as unknown as F,
    cut = inside(x, y, 0).mul(shown),
    hole = mix(mean.hole, cut, detail.bay).mul(proud.oneMinus()) as unknown as F,
    gx = sash.pane.x as unknown as F,
    gy = sash.pane.y as unknown as F,
    panes = cut.mul(inside(gx, gy, 0)),
    pane = mix(mean.pane, panes, detail.bay).mul(proud.oneMinus()) as unknown as F,
    cell = half.mul(2).div(cells),
    cx = gx.add(half).div(cell).fract().mul(cell) as unknown as F,
    clear = box(sash.muntin, cell.sub(sash.muntin) as unknown as F, cx, soft.x as unknown as F)
      .mul(inside(gx, gy, sash.frame.negate() as unknown as F))
      .mul(sash.bar.oneMinus()),
    luck = chanceNode(vec2(bay.add(wide.mul(37)).add(at.w.mul(window.room.salt.building)), level.add(half.mul(11)))),
    interior = {
      high: each as unknown as F,
      up: gy.clamp(0, each) as unknown as F,
      luck,
      shop: sells as F,
      detail: detail.room,
    },
    cover = covering(grid, sash.pane, soft, interior),
    room = chanceNode(vec2(bay.div(3).floor().add(wide.mul(19)), level.add(half.mul(5)))),
    share = tone.w.fract(),
    open = tone.w.floor().div(STEPS_OPEN),
    shopShare = mix(LEFT_ON, 1, open),
    on = mix(
      step(luck.mul(window.room.salt.light).fract(), share),
      step(room.mul(0.75).add(luck.mul(0.25)), shopShare),
      sells,
    ),
    trim = inside(x, y, window.footprint.trim).mul(shown).sub(cut).clamp(0, 1).mul(more.y).mul(sells.oneMinus());
  return {
    finish: more.x as unknown as F,
    tone: tone.xyz as unknown as V3,
    hole,
    pane,
    bar: pane.mul(mix(mean.bars, clear.oneMinus(), detail.thin.mul(detail.bay))) as unknown as F,
    trim: max(trim.mul(detail.thin), proud).mul(hole.oneMinus()) as unknown as F,
    panel: panel as unknown as F,
    reveal: revealShade(sash.pane, slip, half, sells as F, detail.room),
    stone: {
      face: mix(mean.stone, stone.face, detail.room).mul(proud.oneMinus()) as unknown as F,
      shadow: mix(mean.shadow, stone.shadow, detail.room).mul(proud.oneMinus()),
      height: stone.height.mul(detail.thin) as unknown as F,
    },
    shade: shade as unknown as F,
    cover,
    interior,
    frame: mix(vec3(0.27, 0.255, 0.22), vec3(0.09, 0.11, 0.115), max(glass, sells)) as unknown as V3,
    lit: mix(mix(share, shopShare, sells), on, detail.room) as unknown as F,
    shop: sells as F,
    ledges: {
      eave: mix(NEVER, grid.under, step(0.5, laid.low.w)),
      sill: mix(NEVER, sill.sub(y), shown.mul(step(x.abs(), half.add(SIDE)))),
    },
    own: luck.mul(13.7).fract() as unknown as F,
  };
};
