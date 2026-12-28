import {
  attribute,
  Break,
  cameraPosition,
  clamp,
  cross,
  float,
  floor,
  fract,
  If,
  int,
  Loop,
  mix,
  modelWorldMatrix,
  positionGeometry,
  pow,
  smoothstep,
  step,
  texture,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import type { Node } from "three/webgpu";
import * as THREE from "three/webgpu";
import { Surface } from "../draw/blocks/surface.ts";
import { areas } from "../city/sourced.ts";
import { uni } from "../core/core.ts";
import { blend } from "../draw/wave.ts";
import type { Files } from "./files.ts";
import type { plan } from "./plan.ts";
import { goneOf, heightOf, holeOf, ownerAt, season } from "./land.ts";
import { uSprout } from "./look.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const ROW = 16,
  BASE = 8,
  WOODS = 12288,
  RAND = 0.1031;
const hash2 = (p: V2): F => {
  const q = vec3(p.x, p.y, p.x).mul(RAND).fract(),
    d = q.dot(vec3(q.y, q.z, q.x).add(33.33)),
    a = q.add(d);
  return a.x.add(a.y).mul(a.z).fract() as F;
};
const me = uniform(new THREE.Vector3()).onRenderUpdate((_, self) => self.value.copy(uni.uMe.value));
const wave = uniform(new THREE.Vector4()).onRenderUpdate((_, self) => self.value.copy(uni.uWave.value));
const sprout = uniform(0).onRenderUpdate((_, self) => {
  self.value = uSprout.value;
});
const dreamAt = (p: V2): F => {
  const w = clamp(wave.z.sub(p.distance(wave.xy)).div(blend), 0, 1) as F,
    smooth = w.mul(w).mul(w.mul(-2).add(3)) as F;
  return wave.w.greaterThan(0.5).select(smooth, smooth.oneMinus()) as F;
};
const sproutAt = (p: V2): F => {
  const t = clamp(sprout.sub(p.distance(me.xy)).div(sprout.mul(0.25).add(60)), 0, 1) as F;
  return pow(float(1).sub(t), 3).oneMinus() as F;
};
const spared = (at: V2, far: F): F => {
  const inside = areas
    .map((a) =>
      at.x
        .greaterThanEqual(a.west)
        .and(at.x.lessThan(a.east))
        .and(at.y.greaterThanEqual(a.south))
        .and(at.y.lessThan(a.north)),
    )
    .reduce((all, one) => all.or(one));
  return inside.select(smoothstep(40, 55, far), float(1)) as F;
};
const growingOf = (drawn: ReturnType<typeof plan>["uniforms"]) => {
  const wins = drawn.uWin.value.map((w) => uniform(w) as V3),
    lands = drawn.lands.value,
    inWin = (p: V2, k: number): F => {
      const w = wins[k],
        a = p.sub(w.xy).abs();
      return smoothstep(0.86, 0.96, a.x.max(a.y).div(w.z)).oneMinus() as F;
    },
    layer = (p: V2, k: number): F => {
      const w = wins[k],
        uv = p.sub(w.xy).div(w.z.mul(2)).add(0.5) as V2;
      return (texture(lands, uv).depth(int(k)).level(float(0)) as unknown as V4).r as F;
    },
    r = (p: V2): F =>
      inWin(p, 1)
        .greaterThan(0.5)
        .select(layer(p, 1), inWin(p, 2).greaterThan(0).select(layer(p, 2), float(0))) as F;
  return (p: V2): F => {
    const seen = r(p);
    return seen
      .greaterThan(0.86)
      .select(
        float(215),
        seen
          .greaterThan(0.5)
          .select(float(110).add(seen.sub(0.5).div(0.012).clamp(4.5, 25).sub(4.5).div(14).mul(135)), float(0)),
      ) as F;
  };
};
const placementOf = (
  rawNode: V3,
  rawSpot: V2,
  home: V2,
  canopy: THREE.Texture,
  growing: (p: V2) => F,
): { at: V2; tone: V3; thick: F; tall: F; wide: F; stays: Node<"bool">; unit: F } => {
  const unit = rawNode.z.div(ROW * BASE).toVar(),
    size = unit.toVar(),
    id = floor(home.add(rawNode.xy).div(BASE).add(0.5)).add(rawSpot.mul(unit)) as V2,
    up = floor(id.div(unit.mul(2))).mul(unit.mul(2)) as V2,
    r1 = hash2(up.add(unit.mul(0.37))),
    upAt = up.add(unit.mul(vec2(step(0.5, fract(r1.mul(2))), step(0.5, r1)))),
    stays = id.sub(upAt).length().lessThan(0.5),
    cell = id.toVar();
  Loop(9, () => {
    If(size.lessThan(1.5), () => {
      Break();
    });
    size.mulAssign(0.5);
    const q = hash2(cell.add(size.mul(0.37)));
    cell.addAssign(size.mul(vec2(step(0.5, fract(q.mul(2))), step(0.5, q))));
  });
  const at = cell
      .add(0.15)
      .add(vec2(hash2(cell.add(3.1)), hash2(cell.yx.add(7.7))).mul(0.7))
      .mul(BASE) as V2,
    tone = vec3(hash2(cell.add(0.5)), hash2(cell.yx.add(17)), 0) as V3,
    wide = unit.mul(BASE),
    reach = at.x.abs().max(at.y.abs()),
    canopyAt = (lod: F): F => (texture(canopy, at.div(WOODS * 2).add(0.5) as V2).level(lod) as unknown as V4).r as F,
    code = reach.lessThan(12280).select(canopyAt(float(0)).mul(255), growing(at)) as F,
    dream = dreamAt(at),
    lod = wide.div(12).log2().add(1).clamp(0, 6) as F,
    thick = code
      .lessThanEqual(40)
      .select(
        float(0),
        reach.lessThan(12280).select(smoothstep(40, 150, canopyAt(lod).mul(255)), step(200, code)),
      ) as F,
    tall = code.greaterThan(85).select(
      float(4.5).add(code.sub(110).div(135).mul(14)),
      code
        .greaterThan(40)
        .and(tone.y.lessThan(dream.mul(0.45)))
        .select(float(7), float(0)),
    ) as F;
  return { at, tone, thick, tall, wide, stays, unit };
};
const leafColourOf = (leaf: V2, tone: V3): { mask: F; pixel: V3 } => {
  const ever = tone.x.greaterThan(0.86),
    notEver = ever.select(float(0), float(1)) as F,
    ex = leaf.x.div(0.48),
    ey = leaf.y.sub(0.56).div(0.46),
    round = smoothstep(0.98, 1.02, ex.mul(ex).add(ey.mul(ey)).sqrt()).oneMinus() as F,
    coneW = leaf.y.oneMinus().mul(0.46).max(0.001),
    cone = smoothstep(-0.03, 0.03, leaf.x.abs().sub(coneW)).oneMinus().mul(step(0.02, leaf.y)) as F,
    crownMask = ever.select(cone, round) as F,
    trunk = leaf.x
      .abs()
      .lessThan(0.065)
      .and(leaf.y.greaterThan(0.02))
      .and(leaf.y.lessThan(0.34))
      .select(float(1), float(0)) as F,
    crumb = hash2(leaf.mul(vec2(5, 3)).add(tone.xy.mul(50))),
    l = mix(0.055, 0.135, crumb).mul(tone.y.mul(0.5).add(0.8)) as F,
    green = l.mul(mix(vec3(0.52, 0.78, 0.27), vec3(0.68, 0.86, 0.32), tone.y)) as V3,
    fresh = mix(green, l.mul(vec3(1.5, 1.9, 0.5)), season.z.mul(0.7)) as V3,
    turned = clamp(season.y.mul(1.62).sub(tone.x.mul(0.5)), 0, 1).mul(notEver) as F,
    fall = tone.y
      .lessThan(0.35)
      .select(vec3(2.3, 0.62, 0.22), tone.y.lessThan(0.7).select(vec3(2.4, 1.15, 0.25), vec3(2.2, 1.6, 0.35))) as V3,
    autumn = mix(fresh, l.mul(fall), turned) as V3,
    bare = clamp(season.w.mul(1.51).sub(tone.x.mul(0.5)), 0, 1).mul(notEver) as F,
    bark = vec3(0.125, 0.102, 0.086).mul(crumb.mul(0.5).add(0.7)) as V3,
    winter = mix(autumn, bark, bare) as V3,
    snow = season.x
      .mul(smoothstep(0.35, 0.9, leaf.y.mul(0.6).add(crumb.mul(0.5))))
      .mul(ever.select(float(0.55), float(0.28))) as F,
    dusted = mix(winter, vec3(0.6, 0.65, 0.72), snow) as V3,
    trunkColour = vec3(0.105, 0.082, 0.062).mul(crumb.mul(0.6).add(0.7)) as V3;
  return { mask: crownMask.max(trunk) as F, pixel: mix(trunkColour, dusted, crownMask) as V3 };
};
const treeParts =
  (files: Files, high: THREE.Texture, cells: THREE.Texture, drawn: ReturnType<typeof plan>["uniforms"]) =>
  (): ReturnType<Surface["parts"]> => {
    const rawNode = attribute<"vec3">("node", "vec3") as V3,
      rawSpot = attribute<"vec2">("spot", "vec2") as V2,
      home = modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xz.mul(vec2(1, -1)) as V2,
      place = placementOf(rawNode, rawSpot, home, files.canopy.map, growingOf(drawn)),
      up = heightOf(high, files.heights[0].map),
      foot = vec3(place.at.x, up(place.at), place.at.y.negate()) as V3,
      eye = cameraPosition.sub(foot) as V3,
      grow = smoothstep(4.4, 6.0, eye.length().div(rawNode.z)) as F,
      dream = dreamAt(place.at),
      tall = place.tall
        .mul(place.tone.x.mul(0.6).add(0.75))
        .mul(mix(1, 1.3, dream))
        .mul(sproutAt(place.at))
        .mul(spared(place.at, eye.length())) as F,
      wideGrow = place.stays.select(float(1).add(grow), float(1).sub(grow)) as F,
      wide0 = place.wide.mul(mix(0.75, 1.4, place.thick)).mul(wideGrow) as F,
      wide = wide0
        .max(
          step(0.01, wide0)
            .mul(tall)
            .mul(0.8)
            .mul(place.stays.select(float(1), float(2).sub(grow.mul(2)))),
        )
        .min(tall.mul(1.3).mul(place.unit)) as F,
      bare = clamp(season.w.mul(1.51).sub(place.tone.x.mul(0.5)), 0, 1).mul(
        place.tone.x.greaterThan(0.86).select(float(0), float(1)),
      ),
      thin = mix(1, 0.45, bare),
      drawWide = wide.mul(thin) as F,
      back = eye.normalize() as V3,
      side = cross(vec3(0, 1, 0), back).normalize() as V3,
      over = cross(back, side) as V3,
      owner = ownerAt(cells, place.at),
      apart = place.at.sub(vec2(cameraPosition.x, cameraPosition.z.negate())).abs(),
      close = step(apart.x.max(apart.y), 3000) as F,
      gone = goneOf(owner, close),
      toneV = varying(place.tone) as V3,
      leaf = varying(positionGeometry.xy) as V2,
      paint = leafColourOf(leaf, toneV),
      hidden = tall.lessThan(1).or(drawWide.lessThan(1)),
      pos = positionGeometry,
      bump = hash2(place.tone.xy.mul(91).add(pos.xy.mul(7)))
        .mul(0.28)
        .add(0.86) as F,
      local = foot
        .sub(vec3(home.x, 0, home.y.negate()))
        .add(side.mul(pos.x).mul(drawWide).mul(bump))
        .add(over.mul(pos.y.mul(tall).mul(mix(1, bump, step(0.2, pos.y))))) as V3;
    return {
      look: "cloth",
      pixel: paint.pixel,
      rough: float(0.9),
      hole: paint.mask.mul(holeOf(gone)) as F,
      shape: () => ({
        at: hidden.select(vec3(0, -900, 0), local) as V3,
        up: side
          .mul(pos.x)
          .mul(1.5)
          .add(vec3(0, pos.y.mul(0.9).add(0.25), 0))
          .add(back.mul(0.45))
          .normalize() as V3,
      }),
    };
  };
export const tree = (
  files: Files,
  high: THREE.Texture,
  cells: THREE.Texture,
  drawn: ReturnType<typeof plan>["uniforms"],
): Surface => new Surface("far tree", treeParts(files, high, cells, drawn));
