import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  attribute,
  cameraPosition,
  float,
  max,
  min,
  mix,
  normalWorldGeometry,
  positionWorld,
  smoothstep,
  step,
  uniformArray,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { finishOf, FINISHES, LOOKS, rowOf, STEPS } from "./part.ts";
import * as shapes from "./shapes";

type F = Node<"float">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;

const STYLES = 8,
  TALLEST = 999,
  TOPS = { flat: 0, round: 1, pointed: 2 },
  DEEP = 0.22,
  BAR = 0.04;
const table = (pick: (id: number) => readonly [number, number, number, number]) =>
  uniformArray(
    Array.from({ length: LOOKS.length * STYLES }, (_, id) => new THREE.Vector4(...pick(id))),
    "vec4",
  );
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
  return [FINISHES.indexOf(finishOf(id)), row?.trim ?? 0, row?.glass ?? 0, row ? 1 : 0];
});
const box = (from: F, to: F, x: F, soft: F): F =>
  smoothstep(from.sub(soft), from.add(soft), x).mul(
    smoothstep(to.sub(soft), to.add(soft), x).oneMinus(),
  ) as unknown as F;
export interface Openings {
  finish: F;
  tone: V3;
  hole: F;
  pane: F;
  bar: F;
  trim: F;
  frame: V3;
  lit: F;
}
const plan = () => {
  const ink = attribute<"vec4">("color", "vec4"),
    wall = attribute<"vec4">("_wall", "vec4"),
    id = ink.a
      .mul(STEPS * STYLES)
      .add(0.5)
      .toInt(),
    row = <T extends V4>(from: ReturnType<typeof table>): T => from.element(id) as unknown as T,
    span = row(spans),
    hole = row(holes),
    extra = row(extras),
    high = wall.w.abs(),
    told = high.div(1000).add(0.0001).floor(),
    top = high.mod(1000),
    glass = extra.z,
    wide = wall.z.div(max(1, wall.z.div(span.x).add(0.4).floor())),
    counted = max(1, top.sub(0.6).div(span.y).add(0.4).floor()),
    floors = told.greaterThan(0.5).select(told, counted),
    each = top.sub(glass.oneMinus().mul(0.5)).div(floors),
    half = min(span.z, wide.mul(span.w)),
    open = extra.w.mul(
      max(
        glass,
        step(0.01, wall.w)
          .mul(step(2, top))
          .mul(step(min(half, 1).mul(2).add(0.4), wall.z)),
      ),
    ),
    face = varying(vec4(wide, each, half, floors)) as unknown as V4;
  return {
    at: varying(wall.xy),
    face,
    hole: varying(vec4(hole.x.mul(each), hole.y.mul(each), hole.z, hole.w)) as unknown as V4,
    more: varying(vec4(extra.x, extra.y, glass, open)) as unknown as V4,
    tone: varying(ink.rgb) as unknown as V3,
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
export const openings = (): Openings => {
  const { at, face, hole: told, more, tone } = plan(),
    [wide, each, half, floors] = [face.x, face.y, face.z, face.w],
    [sill, head, top, cells] = [told.x, told.y, told.z, told.w],
    [glass, open] = [more.z, more.w],
    soft = vec2(at.x.fwidth(), at.y.fwidth()).add(0.002),
    wider = max(soft.x, soft.y) as unknown as F,
    bay = at.x.div(wide).floor(),
    x = at.x.sub(bay.add(0.5).mul(wide)) as unknown as F,
    level = at.y.div(each).floor(),
    y = at.y.sub(level.mul(each)) as unknown as F,
    shown = open.mul(step(0, at.y)).mul(step(level.add(0.5), floors)) as unknown as F;
  const n = normalWorldGeometry,
    along = vec3(n.z, 0, n.x.negate()),
    ray = positionWorld.sub(cameraPosition).normalize(),
    way = positionWorld.dFdx().dot(along).mul(at.x.dFdx()).add(positionWorld.dFdy().dot(along).mul(at.x.dFdy())).sign(),
    slip = vec2(ray.dot(along).mul(way), ray.y).div(ray.dot(n).abs().max(0.2)).mul(glass.oneMinus().mul(DEEP));
  const inside = (u: F, v: F, grown: F | number): F =>
      smoothstep(wider.negate(), wider, shapeOf(u, v, half, head, top).sub(grown))
        .oneMinus()
        .mul(smoothstep(sill.sub(grown).sub(soft.y), sill.sub(grown).add(soft.y), v)) as unknown as F,
    hole = inside(x, y, 0).mul(shown) as unknown as F,
    gx = x.add(slip.x) as unknown as F,
    gy = y.add(slip.y) as unknown as F,
    pane = hole.mul(inside(gx, gy, 0)) as unknown as F,
    cell = half.mul(2).div(cells),
    cx = gx.add(half).div(cell).fract().mul(cell) as unknown as F,
    thick = float(BAR),
    middle = mix(sill, head, 0.58),
    cross = box(middle.sub(thick) as unknown as F, middle.add(thick) as unknown as F, gy, soft.y as unknown as F).mul(
      glass.oneMinus(),
    ),
    clear = box(thick, cell.sub(thick) as unknown as F, cx, soft.x as unknown as F)
      .mul(inside(gx, gy, -BAR))
      .mul(cross.oneMinus()),
    thin = smoothstep(cell.mul(0.5), cell.mul(0.12), wider),
    bar = pane.mul(clear.oneMinus()).mul(thin) as unknown as F;
  return {
    finish: more.x as unknown as F,
    tone,
    hole,
    pane,
    bar,
    trim: inside(x, y, 0.2).mul(shown).mul(more.y).sub(hole).clamp(0, 1) as unknown as F,
    frame: mix(vec3(0.27, 0.255, 0.22), vec3(0.09, 0.11, 0.115), glass) as unknown as V3,
    lit: step(0.55, shapes.chance(vec2(bay.add(wide.mul(37)), level.add(each.mul(11))))) as unknown as F,
  };
};
