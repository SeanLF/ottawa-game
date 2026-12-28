import * as THREE from "three";
import type { Node } from "three/webgpu";
import { identified } from "../contracts/material-looks.ts";
import {
  attribute,
  exp,
  float,
  fwidth,
  max,
  min,
  mix,
  normalGeometry,
  positionGeometry,
  positionWorld,
  smoothstep,
  step,
  varying,
  vec3,
} from "three/tsl";
import { iceLook } from "../draw/blocks/ice.ts";
import { now } from "../draw/blocks/now.ts";
import { shown } from "../draw/blocks/shown.ts";
import { type Parts, Surface } from "../draw/blocks/surface.ts";
import { edgeColour, edgeField, type Glow, spillAt } from "./glow.ts";
import type { Frame, Loop } from "./turn";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
const iceParts = (spill?: { map: THREE.Texture; glow: Glow }): Parts => {
  const p = varying(attribute<"vec2">("on1", "vec2")),
    info = varying(attribute<"vec4">("rink", "vec4")),
    half = info.xy,
    at = positionWorld.xz,
    edge = max(p.x.abs().sub(half.x), p.y.abs().sub(half.y)) as unknown as F,
    ice = iceLook(at, edge),
    px = max(fwidth(p.x), fwidth(p.y)).add(0.004) as unknown as F,
    u = p.x.abs(),
    blue = half.x.div(3),
    goal = half.x.sub(3.2),
    r = min(3, half.y.mul(0.36)) as unknown as F,
    mark = (x: F, wide: number): F => smoothstep(wide, float(wide).add(px), x.abs()).oneMinus() as unknown as F,
    lines = step(0.5, info.z),
    worn = float(0.62)
      .mul(float(1).sub(ice.dust.mul(0.6)))
      .mul(ice.cloud.mul(0.25).add(0.75)) as unknown as F,
    red = max(mark(u, 0.13), mark(u.sub(goal), 0.03))
      .mul(lines)
      .mul(worn),
    blueLine = max(mark(u.sub(blue), 0.13), mark(p.length().sub(r), 0.03).mul(0.8))
      .mul(lines)
      .mul(worn),
    colour = mix(mix(ice.colour, vec3(0.5, 0.07, 0.06), red), vec3(0.06, 0.14, 0.42), blueLine),
    ax = u,
    ay = p.y.abs(),
    c = half.x.mul(0.66),
    dy1 = ay.sub(half.y),
    dy2 = ay.add(half.y),
    lamp = (dx: F, dy: F): F => exp(dx.mul(dx).add(dy.mul(dy)).div(42).negate()) as unknown as F,
    lit = lamp(ax, dy1)
      .add(lamp(ax, dy2))
      .add(lamp(ax.sub(c), dy1))
      .add(lamp(ax.sub(c), dy2))
      .add(lamp(ax.add(c), dy1))
      .add(lamp(ax.add(c), dy2))
      .mul(step(0.5, info.w)) as unknown as F,
    lampGlow = colour
      .mul(vec3(1, 0.66, 0.36))
      .mul(now.night)
      .mul(lit.min(1.3).mul(1.15).add(0.1)) as unknown as V3,
    base = {
      look: "ice" as const,
      shape: () => ({
        at: positionGeometry.sub(vec3(0, step(shown(attribute<"float">("tell", "float"), now.snow), 0.5).mul(900), 0)),
        up: normalGeometry,
      }),
      pixel: colour,
      rough: ice.rough,
    };
  if (!spill) return { ...base, glow: lampGlow };
  const { far, where } = spillAt(spill.map, p.div(half.mul(2)).add(0.5) as V2),
    amount = float(1).sub(far).clamp(0, 1) as F;
  return {
    ...base,
    glow: lampGlow.mul(0.45).add(edgeColour(spill.glow, where).mul(amount.mul(amount)).mul(now.night).mul(0.28)) as V3,
  };
};
const plain = new Surface(identified("rink"), () => iceParts());
const glowing = new WeakMap<Loop, { glow: Glow; surface: Surface }>();
const surfaceFor = (loop: Loop, frame: Frame, glow?: Glow): Surface => {
  if (!glow) return plain;
  const had = glowing.get(loop);
  if (had?.glow === glow) return had.surface;
  const surface = new Surface(identified("rink"), () => iceParts({ map: edgeField(loop, frame, glow), glow }));
  glowing.set(loop, { glow, surface });
  return surface;
};
export const sheet = (
  loop: Loop,
  frame: Frame,
  level: number,
  lines: boolean,
  light: boolean,
  show: number,
  glow?: Glow,
): THREE.Mesh => {
  const g = new THREE.BufferGeometry(),
    c = Math.cos(frame.turn),
    s = Math.sin(frame.turn),
    { at, mid } = loop,
    order: number[] = [];
  for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(
    at.map(([x, y]) => new THREE.Vector2(x, y)),
    [],
  )) {
    const [p, q, r] = [at[a], at[b], at[d]],
      area = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    order.push(...(area > 0 ? [a, b, d] : [a, d, b]));
  }
  const put = (name: string, size: number, each: (p: [number, number]) => number[]) => {
    g.setAttribute(name, new THREE.Float32BufferAttribute(at.flatMap(each), size));
  };
  put("position", 3, ([x, y]) => [x, level, -y]);
  put("normal", 3, () => [0, 1, 0]);
  put("on1", 2, ([x, y]) => [(x - mid[0]) * c + (y - mid[1]) * s, (y - mid[1]) * c - (x - mid[0]) * s]);
  put("rink", 4, () => [frame.long / 2, frame.wide / 2, lines ? 1 : 0, light ? 1 : 0]);
  put("tell", 1, () => [show]);
  g.setIndex(order);
  const m = new THREE.Mesh(g, surfaceFor(loop, frame, glow));
  m.receiveShadow = true;
  return m;
};
