import type { Texture } from "three";
import {
  attribute,
  cameraPosition,
  cos,
  float,
  fwidth,
  mix,
  modelWorldMatrix,
  normalGeometry,
  positionGeometry,
  sin,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import type { Node } from "three/webgpu";
import { sineNode } from "../../../base/core/hash-noise.ts";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import { Surface } from "../../../base/drawing/shader-nodes/surface-material.ts";
import { roofCover } from "../../../base/drawing/shader-nodes/weather-shader.ts";
import { evenly } from "../../rendering/texture-sets.ts";
import { brickTones, paleTones, type Shade } from "./brick-tones.ts";
import type { Files } from "./far-files.ts";
import { goneOf, heightOf, holeOf, ownerAt, season } from "./far-ground-shader.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const ALL: readonly Shade[] = [...brickTones, ...paleTones];
const hash = (v: F): F => sineNode(v.mul(12.9898).add(78.233));
const is = (a: F, k: number): F => step(a.sub(k).abs(), 0.5);
const box = (v: F, lo: number, hi: number, soft: F): F =>
  smoothstep(float(lo).sub(soft), float(lo).add(soft), v).mul(
    smoothstep(float(hi).sub(soft), float(hi).add(soft), v).oneMinus(),
  );
const shadeAt = (seed: F): V3 => {
  const brick = hash(seed.add(21)).lessThan(0.55),
    pick = hash(seed.add(31)),
    idx = brick
      .select(pick.mul(brickTones.length).floor(), pick.mul(paleTones.length).floor().add(brickTones.length))
      .clamp(0, ALL.length - 1);
  let out = vec3(...ALL[0]) as V3;
  for (let k = 1; k < ALL.length; k += 1) out = mix(out, vec3(...ALL[k]), is(idx, k)) as V3;
  const warm = hash(seed.add(12)).sub(0.5).mul(0.16),
    light = hash(seed.add(11)).mul(0.18).add(0.88);
  return mix(vec3(evenly(out)), out, 0.6)
    .mul(light.mul(0.72))
    .mul(vec3(warm.add(1), float(1), float(1).sub(warm))) as V3;
};
const paintOf = (spot: V4, walls: V4, mark: V4, rest: V3, nrm: V3): { pixel: V3; glow: V3; rough: F } => {
  const roof = step(1.5, rest.y),
    side = nrm.x.abs(),
    along = mix(rest.x.mul(nrm.z), rest.z.mul(nrm.x).negate(), side)
      .add(0.5)
      .mul(mix(spot.z, spot.w, side)),
    u = along.div(3.1),
    v = rest.y.mul(walls.y).div(3.0),
    su = fwidth(u).max(0.004),
    sv = fwidth(v).max(0.004),
    win = box(u.fract(), 0.28, 0.72, su).mul(box(v.fract(), 0.37, 0.74, sv)),
    detail = smoothstep(0.12, 0.35, su.max(sv)).oneMinus(),
    cell = vec2(u.floor(), v.floor()),
    pick = sineNode(cell.dot(vec2(12.9898, 78.233)).add(mark.y.mul(31.7))),
    lit = step(0.62, pick),
    high = smoothstep(22, 34, walls.y),
    wall = mix(
      shadeAt(mark.y),
      mix(vec3(0.07, 0.095, 0.105), vec3(0.23, 0.22, 0.205), hash(mark.y.add(41))),
      high.mul(step(0.3, hash(mark.y.add(37)))),
    ),
    group = su.max(sv).mul(2.5).max(1).log2().ceil().exp2(),
    far = vec2(u, v).div(group),
    dot = box(far.x.fract(), 0.28, 0.72, float(0.12)).mul(box(far.y.fract(), 0.3, 0.74, float(0.12))),
    glass = mix(vec3(0.045, 0.062, 0.085), vec3(0.11, 0.15, 0.19), pick.mul(0.6).add(0.2)),
    walled = mix(mix(wall, vec3(0.075, 0.095, 0.12), dot.mul(0.5).add(0.08)), mix(wall, glass, win.mul(0.92)), detail),
    cover = roofCover(season.x),
    roofed = mix(
      mix(vec3(0.075, 0.075, 0.08), vec3(0.17, 0.13, 0.1), hash(mark.y.add(4))).mul(
        hash(mark.y.add(11)).mul(0.25).add(0.82),
      ),
      mix(vec3(0.72, 0.77, 0.85), vec3(0.78, 0.82, 0.9), hash(mark.y.add(5)).mul(0.5)),
      cover.tint,
    ),
    warm = vec3(1, 0.72, 0.38),
    night = now.night.mul(0.9),
    lamp = sineNode(far.floor().dot(vec2(12.9898, 78.233)).add(mark.y.mul(31.7))),
    bright = mix(dot.mul(step(0.86, lamp)).mul(0.5), win.mul(lit), detail).mul(roof.oneMinus()),
    glow = warm.mul(night).mul(bright) as V3;
  return {
    pixel: mix(walled, roofed, roof) as V3,
    glow,
    rough: mix(float(0.88), mix(float(0.95), float(0.82), cover.depth), roof) as F,
  };
};
const shapeOf = (up: (p: V2) => F, spot: V4, walls: V4, mark: V4) => (): { at: V3; up: V3 } => {
  const turn = mark.x,
    c = cos(turn),
    s = sin(turn),
    side = normalGeometry.x.abs(),
    roof = step(1.5, positionGeometry.y),
    away = vec2(cameraPosition.x, cameraPosition.z.negate()).sub(spot.xy),
    sideFace = c.mul(away.x).add(s.mul(away.y)).lessThan(0).select(float(-1), float(1)),
    frontFace = s.mul(away.x).sub(c.mul(away.y)).lessThan(0).select(float(-1), float(1)),
    facing = roof.greaterThan(0.5).select(float(1), side.greaterThan(0.5).select(sideFace, frontFace)),
    pitch = walls.w,
    upPitch = pitch.greaterThan(0.05),
    over = upPitch.select(float(0.35), float(0)),
    hip = mark.w,
    half = vec2(spot.z, spot.w)
      .mul(0.5)
      .add(vec2(hip, float(1)).mul(over).mul(roof)),
    inset = hip.mul(half.x.min(half.y)),
    ridge = step(2.5, positionGeometry.y),
    lx = positionGeometry.x.mul(facing).mul(2).mul(half.x),
    lz = positionGeometry.z.negate().mul(facing).mul(2).mul(half.y),
    lxIn = lx.sub(lx.sign().mul(inset).mul(ridge)),
    at = spot.xy.add(vec2(c.mul(lxIn).sub(s.mul(lz)), s.mul(lxIn).add(c.mul(lz)))),
    drop = over.mul(pitch).div(spot.w.mul(0.5).max(0.5)),
    eave = step(1.5, positionGeometry.y).mul(step(positionGeometry.y, 2.5)),
    bottom = walls.x.lessThan(0.1).select(float(-4), walls.x),
    base = mix(bottom, walls.y, step(0.5, positionGeometry.y)),
    height = base.sub(drop.mul(eave)).add(pitch.mul(ridge)),
    home = modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xz.mul(vec2(1, -1)),
    rel = at.sub(home),
    mapNorm = vec3(
      facing.mul(c.mul(normalGeometry.x).add(s.mul(normalGeometry.z))),
      normalGeometry.y,
      facing.mul(c.mul(normalGeometry.z).sub(s.mul(normalGeometry.x))),
    ),
    pitched = mapNorm
      .mul(pitch)
      .add(vec3(0, side.greaterThan(0.5).select(inset, half.y), 0))
      .normalize(),
    roofNorm = upPitch.select(pitched, vec3(0, 1, 0));
  return {
    at: vec3(rel.x, up(spot.xy).add(height), rel.y.negate()) as V3,
    up: roof.greaterThan(0.5).select(roofNorm, mapNorm) as V3,
  };
};
const houseParts = (heights: Files["heights"], high: Texture, cells: Texture) => (): ReturnType<Surface["parts"]> => {
  const rawSpot = attribute<"vec4">("spot", "vec4") as V4,
    rawWalls = attribute<"vec4">("walls", "vec4") as V4,
    rawMark = attribute<"vec4">("mark", "vec4") as V4,
    spot = varying(rawSpot) as V4,
    walls = varying(rawWalls) as V4,
    mark = varying(rawMark) as V4,
    rest = varying(positionGeometry) as V3,
    nrm = varying(normalGeometry) as V3,
    eye = vec2(cameraPosition.x, cameraPosition.z.negate()),
    apart = rawSpot.xy.sub(eye).abs(),
    close = step(apart.x.max(apart.y), 3000),
    owner = ownerAt(cells, rawSpot.xy),
    gone = goneOf(owner, close),
    up = heightOf(high, heights[0].map),
    paint = paintOf(spot, walls, mark, rest, nrm);
  return {
    look: "cloth",
    pixel: paint.pixel,
    glow: paint.glow,
    rough: paint.rough,
    hole: holeOf(gone),
    shape: shapeOf(up, rawSpot, rawWalls, rawMark),
  };
};
export const house = ({ heights }: Files, high: Texture, cells: Texture): Surface =>
  new Surface("far house", houseParts(heights, high, cells));
