import * as THREE from "three";
import type { Node } from "three/webgpu";
import {
  attribute,
  cameraPosition,
  clamp,
  float,
  mix,
  normalGeometry,
  normalWorldGeometry,
  positionGeometry,
  renderGroup,
  sin,
  smoothstep,
  step,
  texture,
  positionWorld,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { uni } from "../core/core";
import { blend } from "../draw/wave";
import { now } from "../draw/blocks/now.ts";
import { Surface } from "../draw/blocks/surface.ts";
import look from "./look.json";
import { FULL, LOW, SPAN, neonWaveUniforms, streetGlow, uNeon, uNeonBox, uNeonFull, uStreetBox } from "./values";
import { oldAt } from "../gpu/years.ts";

export type F = Node<"float">;
export type V2 = Node<"vec2">;
export type V3 = Node<"vec3">;
export type V4 = Node<"vec4">;
const wave = uniform(uni.uFront.value as unknown as THREE.Vector4)
    .setGroup(renderGroup)
    .onRenderUpdate((_, self) => self.value.copy(uni.uFront.value)),
  neonU = uniform(new THREE.Vector4())
    .setGroup(renderGroup)
    .onRenderUpdate((_, self) => {
      const n = uNeon.value;
      self.value.set(n.x, n.y, n.z, n.w);
    }),
  full = uniform(uNeonFull.value as unknown as THREE.Vector4)
    .setGroup(renderGroup)
    .onRenderUpdate((_, self) => self.value.copy(uNeonFull.value)),
  ends = uniform(new THREE.Vector2())
    .setGroup(renderGroup)
    .onRenderUpdate((_, self) => {
      const e = (neonWaveUniforms.uNeonEnds as { value: THREE.Vector2 }).value;
      self.value.set(e.x, e.y);
    }),
  streetBox = uniform(uStreetBox.value as unknown as THREE.Vector4)
    .setGroup(renderGroup)
    .onRenderUpdate((_, self) => self.value.copy(uStreetBox.value)),
  colours = look.colours.map((c) => new THREE.Color(c));
export const neonHere = (p: V2): V4 => {
  const share = smoothstep(0, blend, wave.z.sub(p.distance(wave.xy))) as unknown as F,
    moved = full.mul(mix(ends.x, ends.y, share)) as unknown as V4;
  return wave.w.abs().lessThan(0.5).select(neonU, moved) as unknown as V4;
};
const dreamAt = (p: V2): F => {
  const w = clamp(wave.z.sub(p.distance(wave.xy)).div(blend), 0, 1) as unknown as F,
    smooth = w.mul(w).mul(w.mul(-2).add(3));
  return wave.w.greaterThan(0.5).select(smooth, smooth.oneMinus()) as unknown as F;
};
const lightsAt = (map: THREE.Texture, box: V4, p: V2, blur: number | F): V4 => {
  const q = p.sub(box.xy).mul(box.z),
    e = q.sub(0.5).abs(),
    g = texture(map, q).level(typeof blur === "number" ? float(blur) : blur) as unknown as V4,
    edge = smoothstep(0.42, 0.49, e.x.max(e.y)).oneMinus(),
    rgb = g.rgb.mul(g.rgb).mul(FULL).mul(edge);
  return vec4(rgb, float(LOW).add(g.a.mul(SPAN))) as unknown as V4;
};
const neonWeight = uniform(0)
  .setGroup(renderGroup)
  .onRenderUpdate((_, self) => {
    self.value = uNeonBox.value.w;
  });
export const streetLamp = (): V3 => {
  const at = vec2(positionWorld.x, positionWorld.z.negate()) as unknown as V2,
    toward = vec2(normalWorldGeometry.x, normalWorldGeometry.z.negate()).mul(2) as unknown as V2,
    up = normalWorldGeometry.y as unknown as F,
    lamp = lightsAt(streetGlow, streetBox, at.add(toward) as unknown as V2, 0),
    fall = positionWorld.y.sub(lamp.a).max(0).div(3.5).negate().exp() as unknown as F,
    ordinary = wave.w.equal(0).select(float(1), clamp(oldAt(at).add(neonHere(at).w), 0, 1).oneMinus()) as unknown as F,
    lit = lamp.rgb
      .mul(fall)
      .mul(float(0.35).add(up.add(1).min(1).mul(0.5)))
      .mul(ordinary)
      .mul(1.25)
      .mul(neonWeight) as unknown as V3;
  return neonWeight.greaterThan(0.004).select(lit, vec3(0)) as unknown as V3;
};
export const neonPane = (room: V3, own: F, strength: F): V3 => {
  const warm = room.mul(mix(vec3(1), vec3(1.12, 0.8, 0.52), strength)) as unknown as V3,
    t = vec3(0.42, 0.95, 1),
    lens = room
      .dot(vec3(0.35, 0.45, 0.2))
      .mul(t)
      .mul(1.35) as unknown as V3,
    cool = mix(room, lens, strength) as unknown as V3;
  return strength.lessThan(0.004).select(room, own.lessThan(0.88).select(warm, cool)) as unknown as V3;
};
export const neonAir = (c: V3, at: V3): V3 => {
  const far = at.distance(cameraPosition) as unknown as F,
    veil = smoothstep(90, 520, far);
  return mix(c, vec3(0.02, 0.04, 0.045), veil.mul(0.6)) as unknown as V3;
};
const hueOf = (k: F): V3 => {
  const idx = k.add(0.01).floor().mod(colours.length) as unknown as F;
  let out: V3 = vec3(colours[0].r, colours[0].g, colours[0].b);
  for (let n = 1; n < colours.length; n += 1) {
    const c = colours[n],
      hit = step(n - 0.5, idx).mul(step(idx, n + 0.5));
    out = mix(out, vec3(c.r, c.g, c.b), hit) as unknown as V3;
  }
  return out;
};
export interface TubeWords {
  t: THREE.Texture;
  markX: number;
  markY: number;
  baseY: number;
}
const tubeNodes = () => {
  const cellA = attribute<"vec4">("cell", "vec4") as unknown as V4,
    litA = attribute<"vec4">("lit", "vec4") as unknown as V4,
    pos = positionGeometry as unknown as V3,
    sway = step(2.5, litA.y)
      .mul(0.7)
      .mul(cellA.w)
      .mul(sin(now.time.mul(1.1).add(cellA.z))) as unknown as F,
    at = vec3(pos.x.add(sway), pos.y, pos.z.add(sway)) as unknown as V3,
    air = varying(pos) as unknown as V3,
    cell = varying(cellA) as unknown as V4,
    lit = varying(litA) as unknown as V4,
    here = varying(float(1).sub(dreamAt(vec2(pos.x, pos.z.negate())))) as unknown as F,
    shine = neonHere(vec2(air.x, air.z.negate())).x as unknown as F;
  return { at, air, cell, lit, here, shine };
};
const tubeInk = (
  words: TubeWords,
  { cell, lit, air, here, shine }: ReturnType<typeof tubeNodes>,
): { pixel: V3; hole: F } => {
  const hue = hueOf(lit.x),
    kind = lit.y,
    own = lit.z,
    full = lit.w,
    time = now.time,
    blink = float(1).sub(
      float(0.8)
        .mul(step(0.94, own.mul(7).add(time.mul(9).floor().mul(0.618)).fract()))
        .mul(step(0.82, own.mul(31).fract())),
    ) as unknown as F,
    line = mix(hue, vec3(1), 0.15).mul(1.7) as unknown as V3,
    rib = float(0.82).add(float(0.18).mul(smoothstep(0.5, 0.25, cell.x.mul(2).fract().sub(0.5).abs()))),
    mid = float(1).sub(cell.y.sub(0.5).abs().mul(1.5)),
    lantern = full.greaterThan(0.5).select(
      hue.mul(0.05),
      mix(hue, vec3(1, 0.82, 0.55), float(0.3).add(mid.mul(mid).mul(0.35)))
        .mul(mid.mul(1.15).add(0.45))
        .mul(rib)
        .mul(
          sin(time.mul(1.7).add(own.mul(40)))
            .mul(0.12)
            .add(0.88),
        ),
    ) as unknown as V3,
    ink = smoothstep(0.35, 0.65, texture(words.t, cell.xy).r) as unknown as F,
    brightText = mix(hue, vec3(1), ink.mul(0.45))
      .mul(ink)
      .mul(2)
      .add(hue.mul(ink.mul(0.45).add(0.03))) as unknown as V3,
    darkText = mix(mix(hue, vec3(1), 0.12).mul(0.75), vec3(0.006, 0.01, 0.012), ink) as unknown as V3,
    text = full
      .greaterThan(0.5)
      .select(darkText, brightText)
      .add(hue.mul(cell.w.mul(1.5)))
      .mul(blink) as unknown as V3,
    p = cell.xy,
    q = cell.zw as unknown as V2,
    mark = full.sub(0.5).floor(),
    markAt = vec2(
      mark.add(p.x.mul(0.5).add(0.5)).mul(words.markX),
      float(words.baseY).add(float(1).sub(p.y.mul(0.5).add(0.5)).mul(words.markY)),
    ) as unknown as V2,
    markInk = smoothstep(0.4, 0.6, texture(words.t, markAt).r) as unknown as F,
    other3 = hueOf(lit.x.add(3)),
    special = mix(hue.mul(0.07), other3.mul(0.2), q.y)
      .add(mix(hue, vec3(1), 0.35).mul(1.5).mul(markInk))
      .mul(blink) as unknown as V3,
    waveValue = float(0.5).add(
      float(0.5).mul(
        sin(
          q.x
            .mul(9)
            .add(sin(q.y.mul(6).add(time.mul(0.6)).add(own.mul(40))).mul(2))
            .add(time.mul(0.5)),
        ),
      ),
    ) as unknown as F,
    sunT = smoothstep(
      0.3,
      0.28,
      vec2(q.x, q.y).distance(vec2(0.5, 0.62).add(vec2(0.2, 0).mul(sin(own.mul(60))))),
    ) as unknown as F,
    other2 = hueOf(lit.x.add(2)),
    panel = mix(hue.mul(0.22), other2.mul(0.3), waveValue.mul(q.y))
      .add(other2.mul(sunT.mul(0.55)))
      .mul(1.25)
      .mul(sin(cell.w.mul(90)).mul(0.25).add(0.75)) as unknown as V3,
    picked = kind
      .lessThan(0.5)
      .select(
        line,
        kind
          .greaterThan(2.5)
          .select(lantern, kind.greaterThan(1.5).select(text, full.greaterThan(0.5).select(special, panel))),
      ),
    pixel = neonAir(picked as unknown as V3, air).mul(shine) as unknown as V3;
  return { pixel, hole: step(0.98, here).mul(step(0.004, shine)) };
};
export const tubeLook = (words: TubeWords): Surface => {
  const surface = new Surface(
    "neon-tube",
    () => {
      const nodes = tubeNodes(),
        ink = tubeInk(words, nodes);
      return {
        look: "neon" as const,
        unlit: true,
        pixel: ink.pixel,
        hole: ink.hole,
        shape: () => ({ at: nodes.at, up: normalGeometry as unknown as V3 }),
      };
    },
    THREE.DoubleSide,
  );
  surface.fog = false;
  return surface;
};
