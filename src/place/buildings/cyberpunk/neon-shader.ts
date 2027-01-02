import * as THREE from "three";
import {
  attribute,
  cameraPosition,
  clamp,
  float,
  mix,
  normalGeometry,
  positionGeometry,
  renderGroup,
  sin,
  smoothstep,
  step,
  texture,
  uniform,
  varying,
  vec2,
  vec3,
} from "three/tsl";
import type { Node } from "three/webgpu";
import { uni } from "../../../base/core/runtime-globals.ts";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import { Surface } from "../../../base/drawing/shader-nodes/surface-material.ts";
import { blend } from "../../../base/drawing/wave.ts";
import look from "./look.json" with { type: "json" };
import { neonWaveUniforms, uNeon, uNeonFull } from "./neon-uniforms.ts";

export type F = Node<"float">;
export type V2 = Node<"vec2">;
export type V3 = Node<"vec3">;
export type V4 = Node<"vec4">;
const wave = uniform(uni.uFront.value)
    .setGroup(renderGroup)
    .onRenderUpdate((_, self) => self.value.copy(uni.uFront.value)),
  neonU = uniform(new THREE.Vector4())
    .setGroup(renderGroup)
    .onRenderUpdate((_, self) => {
      const n = uNeon.value;
      self.value.set(n.x, n.y, n.z, n.w);
    }),
  full = uniform(uNeonFull.value)
    .setGroup(renderGroup)
    .onRenderUpdate((_, self) => self.value.copy(uNeonFull.value)),
  ends = uniform(new THREE.Vector2())
    .setGroup(renderGroup)
    .onRenderUpdate((_, self) => {
      const e = (neonWaveUniforms.uNeonEnds as { value: THREE.Vector2 }).value;
      self.value.set(e.x, e.y);
    }),
  colours = look.colours.map((c) => new THREE.Color(c));
export const neonHere = (p: V2): V4 => {
  const share = smoothstep(0, blend, wave.z.sub(p.distance(wave.xy))),
    moved = full.mul(mix(ends.x, ends.y, share));
  return wave.w.abs().lessThan(0.5).select(neonU, moved);
};
const dreamAt = (p: V2): F => {
  const w = clamp(wave.z.sub(p.distance(wave.xy)).div(blend), 0, 1),
    smooth = w.mul(w).mul(w.mul(-2).add(3));
  return wave.w.greaterThan(0.5).select(smooth, smooth.oneMinus());
};
export const neonPane = (room: V3, own: F, strength: F, detail?: F): V3 => {
  const warm = room.mul(mix(vec3(1), vec3(1.12, 0.8, 0.52), strength)),
    t = vec3(0.42, 0.95, 1),
    lens = room
      .dot(vec3(0.35, 0.45, 0.2))
      .mul(t)
      .mul(1.35),
    cool = mix(room, lens, strength);
  const warmChance = 0.88,
    pick = own.lessThan(warmChance),
    tint = detail ? mix(cool, warm, mix(warmChance, pick.select(1, 0), detail)) : pick.select(warm, cool);
  return strength.lessThan(0.004).select(room, tint);
};
export const neonAir = (c: V3, at: V3): V3 => {
  const far = at.distance(cameraPosition),
    veil = smoothstep(90, 520, far);
  return mix(c, vec3(0.02, 0.04, 0.045), veil.mul(0.6));
};
const hueOf = (k: F): V3 => {
  const idx = k.add(0.01).floor().mod(colours.length);
  let out: V3 = vec3(colours[0].r, colours[0].g, colours[0].b);
  for (let n = 1; n < colours.length; n += 1) {
    const c = colours[n],
      hit = step(n - 0.5, idx).mul(step(idx, n + 0.5));
    out = mix(out, vec3(c.r, c.g, c.b), hit);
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
  const cellA = attribute<"vec4">("cell", "vec4"),
    litA = attribute<"vec4">("lit", "vec4"),
    pos = positionGeometry,
    sway = step(2.5, litA.y)
      .mul(0.7)
      .mul(cellA.w)
      .mul(sin(now.time.mul(1.1).add(cellA.z))),
    at = vec3(pos.x.add(sway), pos.y, pos.z.add(sway)),
    air = varying(pos),
    cell = varying(cellA),
    lit = varying(litA),
    here = varying(float(1).sub(dreamAt(vec2(pos.x, pos.z.negate())))),
    shine = neonHere(vec2(air.x, air.z.negate())).x;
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
    ),
    line = mix(hue, vec3(1), 0.15).mul(1.7),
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
    ),
    ink = smoothstep(0.35, 0.65, texture(words.t, cell.xy).r),
    brightText = mix(hue, vec3(1), ink.mul(0.45))
      .mul(ink)
      .mul(2)
      .add(hue.mul(ink.mul(0.45).add(0.03))),
    darkText = mix(mix(hue, vec3(1), 0.12).mul(0.75), vec3(0.006, 0.01, 0.012), ink),
    text = full
      .greaterThan(0.5)
      .select(darkText, brightText)
      .add(hue.mul(cell.w.mul(1.5)))
      .mul(blink),
    p = cell.xy,
    q = cell.zw,
    mark = full.sub(0.5).floor(),
    markAt = vec2(
      mark.add(p.x.mul(0.5).add(0.5)).mul(words.markX),
      float(words.baseY).add(float(1).sub(p.y.mul(0.5).add(0.5)).mul(words.markY)),
    ),
    markInk = smoothstep(0.4, 0.6, texture(words.t, markAt).r),
    other3 = hueOf(lit.x.add(3)),
    special = mix(hue.mul(0.07), other3.mul(0.2), q.y)
      .add(mix(hue, vec3(1), 0.35).mul(1.5).mul(markInk))
      .mul(blink),
    waveValue = float(0.5).add(
      float(0.5).mul(
        sin(
          q.x
            .mul(9)
            .add(sin(q.y.mul(6).add(time.mul(0.6)).add(own.mul(40))).mul(2))
            .add(time.mul(0.5)),
        ),
      ),
    ),
    sunT = smoothstep(0.3, 0.28, vec2(q.x, q.y).distance(vec2(0.5, 0.62).add(vec2(0.2, 0).mul(sin(own.mul(60)))))),
    other2 = hueOf(lit.x.add(2)),
    panel = mix(hue.mul(0.22), other2.mul(0.3), waveValue.mul(q.y))
      .add(other2.mul(sunT.mul(0.55)))
      .mul(1.25)
      .mul(sin(cell.w.mul(90)).mul(0.25).add(0.75)),
    picked = kind
      .lessThan(0.5)
      .select(
        line,
        kind
          .greaterThan(2.5)
          .select(lantern, kind.greaterThan(1.5).select(text, full.greaterThan(0.5).select(special, panel))),
      ),
    pixel = neonAir(picked, air).mul(shine);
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
        shape: () => ({ at: nodes.at, up: normalGeometry }),
      };
    },
    THREE.DoubleSide,
  );
  surface.fog = false;
  return surface;
};
