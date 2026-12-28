import * as THREE from "three";
import { NodeMaterial } from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  attribute,
  cameraPosition,
  cameraProjectionMatrix,
  dot,
  float,
  frontFacing,
  fwidth,
  mix,
  modelViewMatrix,
  normalize,
  positionGeometry,
  smoothstep,
  step,
  texture,
  textureLevel,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { now } from "../draw/blocks/now.ts";
import { blend } from "../draw/wave";
import look from "./look.json";
import { neonWaveUniforms } from "./shader";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const { uFront, uNeon, uNeonEnds, uNeonFull } = neonWaveUniforms,
  frontEdge = uniform(uFront.value) as unknown as V4,
  flat = uniform(new THREE.Vector4()).onRenderUpdate((_, self) => {
    self.value.set(uNeon.value.x, uNeon.value.y, uNeon.value.z, uNeon.value.w);
  }) as unknown as V4,
  ends = uniform(uNeonEnds.value) as unknown as V2,
  full = uniform(uNeonFull.value) as unknown as V4,
  snowH = (p: V2): F => dot(p, vec2(12.9898, 78.233)).sin().mul(43758.5453).fract() as F,
  snowN = (p: V2): F => {
    const i = p.floor() as V2,
      f = p.fract() as V2,
      u = f.mul(f).mul(vec2(3, 3).sub(f.mul(2))) as V2;
    return mix(
      mix(snowH(i), snowH(i.add(vec2(1, 0))), u.x),
      mix(snowH(i.add(vec2(0, 1))), snowH(i.add(vec2(1, 1))), u.x),
      u.y,
    ) as F;
  },
  cityMix = (p: V2, strengths: V3): F => {
    const near = smoothstep(0, blend, frontEdge.z.sub(p.sub(frontEdge.xy as V2).length())) as F,
      changed = mix(strengths.y, strengths.z, near) as F,
      same = strengths.y.equal(strengths.z).select(strengths.y, changed) as F;
    return frontEdge.w.equal(0).select(strengths.x, same) as F;
  },
  neonHere = (p: V2): V4 => {
    const wave = full.mul(cityMix(p, vec3(0, ends.x, ends.y))) as V4;
    return frontEdge.w.equal(0).select(flat, wave) as V4;
  },
  neonAir = (c: V3, at: V3): V3 => {
    const away = at.sub(cameraPosition) as V3,
      far = away.length() as F,
      low = float(0.5).mul(at.y.add(cameraPosition.y)).sub(70).max(0).negate().div(85).exp() as F,
      high = at.y.sub(70).max(0) as F,
      base = at.xz.mul(0.006) as V2,
      shift = now.time.mul(0.01).add(at.y.mul(0.004)) as F,
      drift = snowN(vec2(base.x.add(shift), base.y.add(shift))) as F,
      veil = float(1).sub(
        far
          .mul(float(0.0005).add(low.mul(0.0015)))
          .negate()
          .exp(),
      ) as F,
      cloud = smoothstep(210, 400, high.add(drift.mul(110)).sub(40)).mul(0.82) as F,
      glow = mix(vec3(0.01, 0.032, 0.04), vec3(0.085, 0.052, 0.026), high.negate().div(60).exp().mul(0.8)) as V3;
    return mix(mix(c, glow, veil), vec3(0.016, 0.034, 0.04), cloud.mul(smoothstep(60, 500, far))) as V3;
  },
  down = (lo: number | F, hi: number | F, x: F): F => smoothstep(lo, hi, x).oneMinus() as F,
  ball = (p: V2, r: number, sun: V2, e: F): F => {
    const rn = float(r),
      d = p.length() as F,
      z = rn.mul(rn).sub(d.mul(d)).max(0).sqrt() as F,
      n = vec3(p.x, p.y, z).div(rn) as V3,
      l = dot(n, normalize(vec3(sun.x, sun.y, 0.35))).max(0) as F,
      base = n.xy.mul(5).div(float(0.6).add(n.z)) as V2,
      shift = rn.mul(40).add(now.time.mul(0.02)) as F,
      marks = float(0.55).add(float(0.45).mul(snowN(vec2(base.x.add(shift), base.y.add(shift))))) as F;
    return l
      .mul(marks)
      .add(0.1)
      .add(smoothstep(rn.mul(0.86), rn, d).mul(0.5))
      .mul(down(rn.sub(e), rn.add(e), d)) as F;
  },
  mark0 = (p: V2, t: F, e: F): V3 => {
    const a = vec3(1, 0.56, 0.2) as V3,
      b = vec3(0.2, 0.88, 0.86) as V3,
      s = t.mul(0.16) as F,
      side = s.cos() as F,
      o = vec2(side.mul(0.52), s.sin().mul(0.1)) as V2,
      show = s.sin().greaterThan(0).or(side.abs().greaterThan(0.62)).select(float(1), float(0)) as F,
      c = a
        .mul(ball(p.add(o.mul(0.35)) as V2, 0.42, vec2(0.8, 0.5) as V2, e))
        .add(b.mul(ball(p.sub(o.mul(1.25)) as V2, 0.17, vec2(-0.7, 0.4) as V2, e)).mul(show)) as V3,
      ring = p.mul(vec2(1, 4.2)).length().sub(0.72).abs() as F;
    return c.add(b.mul(0.35).mul(down(0, float(0.03).add(e.mul(2)), ring))) as V3;
  },
  mark1 = (p: V2, t: F, e: F): V3 => {
    const a = vec3(1, 0.56, 0.2) as V3,
      b = vec3(0.2, 0.88, 0.86) as V3,
      px = p.x.add(t.mul(0.5).sin().mul(0.06)) as F,
      bend = float(0.1)
        .mul(px.mul(4).sub(t.mul(1.6)).sin())
        .mul(down(-0.8, 0.5, p.x)) as F,
      at = vec2(px, p.y.sub(bend)) as V2,
      body = at.mul(vec2(1, 2.9)).length().sub(0.56) as F,
      tail = at.y
        .abs()
        .sub(float(0.42).mul(at.x.negate().sub(0.42)))
        .max(at.x.add(0.42).max(at.x.negate().sub(0.86))) as F,
      d = body.min(tail) as F,
      cell = vec2(at.x.mul(9).add(float(0.5).mul(at.y.mul(14).floor().mod(2))), at.y.mul(14)) as V2,
      scale = float(0.55).add(float(0.45).mul(smoothstep(0.35, 0.5, cell.fract().sub(vec2(0.5, 0.5)).length()))) as F,
      tone = mix(a, b, smoothstep(-0.5, 0.6, at.x.add(t.mul(0.3).sin().mul(0.3)))) as V3,
      c = tone.mul(
        down(e.negate(), e, d)
          .mul(scale)
          .mul(0.55)
          .add(down(0, 0.035, d).mul(0.9)),
      ) as V3;
    return c.mul(down(0.03, 0.05, at.sub(vec2(0.36, 0.045)).length())) as V3;
  },
  mark2 = (p: V2, t: F, e: F): V3 => {
    const a = vec3(1, 0.56, 0.2) as V3,
      b = vec3(0.2, 0.88, 0.86) as V3;
    let c: V3 = vec3(0) as V3;
    for (let k = 0; k < 4; k += 1) {
      const w = t
          .mul(0.11)
          .add(k * 0.25)
          .fract() as F,
        m = vec2(Math.sin(k * 2.4) * 0.35, Math.cos(k * 1.7) * 0.1) as V2,
        curve = p.sub(m).mul(vec2(1, 2.6)).length().sub(w.mul(0.85)).abs() as F,
        tone = k < 3 ? b : a;
      c = c.add(
        tone
          .mul(down(0, float(0.03).add(e), curve))
          .mul(w.oneMinus())
          .mul(1.2),
      ) as V3;
    }
    return c;
  };
const projectOf = (says: THREE.Texture, vCell: V4, vCut: V4, vAir: V3): NodeMaterial => {
  const t = now.time as F,
    q = vec2(frontFacing.select(vCell.x, vCell.x.negate()), vCell.y) as V2,
    e = fwidth(q.y).mul(1.2).add(0.002) as F,
    kind = vCell.z as F,
    p = q.sub(vec2(0, 0.22)) as V2,
    a = vec3(1, 0.56, 0.2) as V3,
    marks = kind.lessThan(0.5).select(mark0(p, t, e), kind.lessThan(1.5).select(mark1(p, t, e), mark2(p, t, e))) as V3,
    u = vec2(q.x.add(0.86).div(1.72), q.y.add(0.86).div(vCell.w)) as V2,
    inside = u.x.greaterThan(0).and(u.x.lessThan(1)).and(u.y.greaterThan(0)).and(u.y.lessThan(1)),
    s = vCut.xy.add(vec2(u.x, float(1).sub(u.y)).mul(vCut.zw)) as V2,
    decal = a.mul(
      texture(says, s)
        .r.mul(1.5)
        .add(textureLevel(says, s, float(3)).r.mul(0.4)),
    ) as V3,
    line = float(0.72).add(
      float(0.28)
        .mul(vAir.y.mul(9).sub(t.mul(5)).sin())
        .mul(float(1).sub(smoothstep(0.25, 0.7, fwidth(vAir.y).mul(1.5)))),
    ) as F,
    slip = step(0.985, snowH(vec2(t.mul(7).floor(), kind))).mul(0.5) as F,
    rim = down(0.86, 1.0, q.x.abs().max(q.y.abs())) as F,
    lit = marks
      .add(inside.select(decal, vec3(0)))
      .mul(line)
      .mul(float(1).sub(slip))
      .mul(rim)
      .mul(float(0.85).add(float(0.15).mul(t.mul(1.3).add(kind.mul(2)).sin()))) as V3,
    aired = neonAir(lit, vAir)
      .sub(neonAir(vec3(0), vAir))
      .max(0) as V3,
    shine = neonHere(vec2(vAir.x, vAir.z.negate())) as V4,
    color = aired.mul(1.05).mul(shine.x) as V3,
    clip = cameraProjectionMatrix.mul(modelViewMatrix.mul(vec4(positionGeometry, 1))) as unknown as V4;
  return Object.assign(new NodeMaterial(), {
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    vertexNode: clip,
    fragmentNode: vec4(color, 1),
  });
};
const material = (says: THREE.Texture) => {
  const cell = attribute<"vec4">("cell", "vec4"),
    cut = attribute<"vec4">("cut", "vec4"),
    vCell = varying(cell) as unknown as V4,
    vCut = varying(cut) as unknown as V4,
    vAir = varying(positionGeometry) as unknown as V3;
  return projectOf(says, vCell, vCut, vAir);
};
export const projections = (
  says: THREE.Texture,
  cuts: readonly number[][],
  shapeOf: (word: number) => number,
): THREE.Mesh => {
  const at: number[] = [],
    cell: number[] = [],
    cut: number[] = [],
    index: number[] = [];
  for (const { x, y, z, wide, turn, kind, word } of look.projections) {
    const n = look.says.findIndex(([w]) => w === word),
      o = at.length / 3,
      ux = (Math.cos(turn) * wide) / 2,
      uy = (Math.sin(turn) * wide) / 2;
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      at.push(x + ux * a, z + (wide / 2) * b, -(y + uy * a));
      cell.push(a, b, kind, 1.72 / shapeOf(n));
      cut.push(...cuts[n]);
    }
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("cell", new THREE.Float32BufferAttribute(cell, 4));
  g.setAttribute("cut", new THREE.Float32BufferAttribute(cut, 4));
  g.setIndex(index);
  const m = new THREE.Mesh(g, material(says));
  m.renderOrder = 11;
  m.frustumCulled = false;
  return m;
};
