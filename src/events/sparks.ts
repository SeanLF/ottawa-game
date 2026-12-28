import { glintNode } from "../core/chance.ts";
import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  attribute,
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  float,
  instanceIndex,
  mix,
  positionGeometry,
  smoothstep,
  step,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { me, onChip, uni } from "../core/core";
import { sounds } from "../sound/sounds.ts";
import table from "./fireworks.json";
import { inAir, KINDS, type Shell, shines, WATER } from "./fireworks";
import { FAR } from "./hearing.ts";
import { SLOTS, STARS } from "./slots.ts";
import type { Spot } from "./shows";
import { whole } from "./whole";

const SITES: readonly Spot[] = Object.values(table.sites).map((site) => (([x, y]) => ({ x, y }))(site[2])),
  over = (): Spot =>
    SITES.reduce((a, b) => (Math.hypot(a.x - me.x, a.y - me.y) < Math.hypot(b.x - me.x, b.y - me.y) ? a : b));
const SPEED = 343,
  SWARM = SLOTS * STARS,
  LEAF = [
    [0, -0.5],
    [0.015, -0.21],
    [0.29, -0.25],
    [0.25, -0.14],
    [0.46, 0.04],
    [0.4, 0.07],
    [0.45, 0.24],
    [0.29, 0.2],
    [0.26, 0.27],
    [0.13, 0.12],
    [0.19, 0.4],
    [0.1, 0.35],
    [0, 0.5],
  ];
type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
type B = Node<"bool">;
interface Spark {
  a: V3;
  b: V3;
  tint: V3;
  much: F;
  wide: F;
  flash: F;
  alive: B;
}
const kinds = Object.values(table.kinds),
  chance = (n: F): F => glintNode(n.mul(91.345).add(3.1)),
  flown = (way: V3, how: V4, age: F): V3 => {
    const a = age.max(0),
      slow = how.x.mul(a).negate().exp().oneMinus();
    return way.mul(slow).sub(
      vec3(
        0,
        how.y
          .mul(a.sub(slow.div(how.x)))
          .div(how.x)
          .mul(1.9),
        0,
      ),
    );
  },
  between = (kind: F, i: number): B => kind.greaterThan(i - 0.5).and(kind.lessThan(i + 0.5)) as B,
  pick = <T extends V2 | V4>(kind: F, rows: readonly T[]): T => {
    let out = rows[rows.length - 1];
    for (let i = rows.length - 2; i >= 0; i -= 1)
      out = kind
        .greaterThan(i - 0.5)
        .and(kind.lessThan(i + 0.5))
        .select(rows[i], out) as unknown as T;
    return out;
  },
  leafSegment = (i: number, on: F): V2 =>
    mix(vec2(LEAF[i][0], LEAF[i][1]), vec2(LEAF[i + 1][0], LEAF[i + 1][1]), on.sub(i)).mul(2),
  leafCurve = (on: F): V2 => {
    let out = leafSegment(LEAF.length - 2, on);
    for (let i = LEAF.length - 3; i >= 0; i -= 1)
      out = on
        .greaterThanEqual(i)
        .and(on.lessThan(i + 1))
        .select(leafSegment(i, on), out) as unknown as V2;
    return out;
  },
  starK = float(instanceIndex.mod(STARS)),
  spotAttr = attribute<"vec4">("spot", "vec4"),
  lookAttr = attribute<"vec4">("look", "vec4"),
  fromAttr = attribute<"vec3">("from", "vec3"),
  toAttr = attribute<"vec3">("to", "vec3"),
  starPos = positionGeometry,
  starKind = lookAttr.x,
  starSeed = lookAttr.z.mul(517).add(starK),
  starR1 = chance(starSeed),
  starR2 = chance(starSeed.add(0.37)),
  starR3 = chance(starSeed.add(0.71)),
  starHow = pick(
    starKind,
    kinds.map((row) => vec4(row.brakes, row.falls, row.trail, row.burns)),
  ),
  starLook = pick(
    starKind,
    kinds.map((row) => vec2(row.opens, row.wide)),
  ),
  starReach = starLook.x.mul(lookAttr.y),
  starLasts = starHow.w,
  launchOf = (age: F): Spark => {
    const left = starK.mul(0.045).mul(starR1.mul(0.8).add(0.6)),
      u = float(1).add(age.sub(left).div(lookAttr.w)),
      v = float(1).add(age.sub(left).sub(0.1).div(lookAttr.w)),
      up = spotAttr.y.sub(WATER),
      rise = (t: F): F => float(1).sub(float(1).sub(t).pow(2)),
      shift = vec3(starR1, starR2, starR3)
        .sub(0.5)
        .mul(left)
        .mul(3)
        .sub(vec3(0, left.mul(left).mul(3), 0)),
      a = vec3(spotAttr.x, float(WATER).add(up.mul(rise(u))), spotAttr.z).add(shift),
      b = vec3(spotAttr.x, float(WATER).add(up.mul(rise(v))), spotAttr.z).add(shift);
    return {
      a,
      b,
      tint: vec3(1, 0.62, 0.28),
      much: starK
        .lessThan(1)
        .select(float(1.6), float(0.5).mul(float(1).sub(left.div(2.4))))
        .mul(smoothstep(0, 0.08, u)),
      wide: starK.lessThan(1).select(float(0.8), float(0.35)),
      flash: float(0),
      alive: starK.lessThanEqual(44).and(v.greaterThanEqual(0)),
    };
  },
  starOf = (age: F, show: F): Spark => {
    const y1 = float(1).sub(starK.add(0.5).mul(2).div(STARS)),
      turn = starK.mul(2.399963).add(lookAttr.z.mul(6.283)),
      flat1 = float(1).sub(y1.mul(y1)).max(0).sqrt(),
      even = float(0.94).add(starR1.mul(0.12)),
      base = vec3(flat1.mul(turn.cos()), y1, flat1.mul(turn.sin())).mul(even),
      ringOn = between(starKind, 4),
      t1 = starK.div(STARS * 0.6).mul(6.28318),
      lean = lookAttr.z.mul(2.4).sub(1.2),
      ringWay = t1
        .lessThan(6.2831)
        .select(vec3(t1.cos(), t1.sin().mul(lean.sin()), t1.sin().mul(lean.cos())), base.mul(0.42)),
      way0 = ringOn.select(ringWay, base),
      tint0 = ringOn.and(t1.greaterThanEqual(6.2831)).select(toAttr, fromAttr),
      palmOn = between(starKind, 3),
      arm = starK.mod(15),
      part = starK.div(15).floor().div(16),
      y2 = float(1).sub(arm.add(0.5).mul(1.25).div(15)),
      t2 = arm.mul(2.399963).add(lookAttr.z.mul(6.283)),
      flat2 = float(1).sub(y2.mul(y2)).max(0).sqrt(),
      palmWay = vec3(flat2.mul(t2.cos()), y2, flat2.mul(t2.sin()))
        .mul(float(1).sub(part.mul(0.42)))
        .add(vec3(starR1, starR2, starR3).sub(0.5).mul(0.07)),
      way1 = palmOn.select(palmWay, way0),
      wide0 = palmOn.select(starLook.y.mul(float(1).sub(part.mul(0.6))), starLook.y),
      leafOn = between(starKind, 6),
      at1 = starK.div(STARS - 1).mul((LEAF.length - 1) * 2),
      side = at1.greaterThan(LEAF.length - 1).select(float(-1), float(1)),
      on = side.greaterThan(0).select(at1, float((LEAF.length - 1) * 2).sub(at1)),
      q = leafCurve(on),
      off = spotAttr.xyz.sub(cameraPosition),
      right = vec3(off.z.negate(), 0, off.x).normalize(),
      leafWay = right
        .mul(q.x)
        .mul(side)
        .add(vec3(0, q.y, 0)),
      way = leafOn.select(leafWay, way1),
      speed = way.mul(starReach),
      a = spotAttr.xyz.add(flown(speed, starHow, age)),
      b = spotAttr.xyz.add(flown(speed, starHow, age.sub(starHow.z.mul(age.add(0.25).min(1))))),
      left = age.div(starLasts.mul(float(0.8).add(starR2.mul(0.2)))),
      much0 = float(1)
        .sub(smoothstep(0.45, 1, left))
        .mul(float(0.75).add(age.mul(-3).exp().mul(0.9))),
      tint1 = mix(tint0, toAttr, smoothstep(0.3, 0.5, left)),
      tint2 = mix(tint1, vec3(1), float(0.75).mul(age.mul(-9).exp())),
      crackleOn = between(starKind, 5),
      late = smoothstep(0.42, 0.55, left),
      sparkle = chance(starSeed.add(show.mul(14).floor().mul(1.7))),
      much1 = crackleOn.select(much0.mul(mix(float(1), step(0.72, sparkle).mul(3.2), late)), much0),
      tint3 = crackleOn.select(mix(tint2, vec3(1, 0.95, 0.85), late), tint2),
      willowOn = between(starKind, 2),
      flick = chance(starSeed.add(show.mul(9).floor().mul(2.3))),
      much2 = willowOn.select(much1.mul(float(0.62).add(step(0.35, flick).mul(0.38))), much1),
      isFlash = starK.greaterThan(STARS - 1.5),
      flashMany = age
        .mul(-6)
        .exp()
        .mul(0.55)
        .add(float(0.05).mul(float(1).sub(age.div(1.8)).max(0))),
      flashWide = starReach.mul(age.mul(0.3).add(1.25));
    return {
      a: isFlash.select(spotAttr.xyz, a),
      b: isFlash.select(spotAttr.xyz, b),
      tint: isFlash.select(fromAttr, tint3),
      much: isFlash.select(flashMany, much2),
      wide: isFlash.select(flashWide, wide0),
      flash: isFlash.select(float(1), float(0)),
      alive: age.lessThanEqual(starLasts),
    };
  },
  sparkOf = (mirror: boolean, show: F, dot: F) => {
    const age = show.sub(spotAttr.w),
      launch = launchOf(age),
      star = starOf(age, show),
      isLaunch = age.lessThan(0),
      a0 = isLaunch.select(launch.a, star.a),
      b0 = isLaunch.select(launch.b, star.b),
      tint0 = isLaunch.select(launch.tint, star.tint),
      flash = isLaunch.select(launch.flash, star.flash);
    let a = a0,
      b = b0,
      tint = tint0,
      much = isLaunch.select(launch.much, star.much),
      wide = isLaunch.select(launch.wide, star.wide),
      alive = isLaunch.and(launch.alive).or(age.greaterThanEqual(0).and(star.alive));
    let lies: V3 = cameraPosition;
    alive = alive.and(much.greaterThanEqual(0.004));
    if (mirror) {
      a = vec3(a.x, float(2 * WATER).sub(a.y), a.z);
      b = vec3(b.x, float(2 * WATER).sub(b.y), b.z);
      const s = cameraPosition.y.sub(WATER).div(cameraPosition.y.sub(a.y).max(0.01)),
        flat = mix(cameraPosition, a, s);
      lies = vec3(flat.x, flat.y.add(0.12), flat.z);
      const wave = lies.x
          .mul(0.31)
          .add(show.mul(2.1))
          .sin()
          .add(lies.z.mul(0.43).sub(show.mul(1.7)).add(starK).sin()),
        low = cameraPosition.y.sub(WATER).div(cameraPosition.sub(lies).length().max(1e-4)),
        aside = a
          .sub(cameraPosition)
          .cross(vec3(0, 1, 0))
          .normalize();
      a = a.add(aside.mul(wave).mul(2.2));
      b = b.add(aside.mul(wave).mul(2.2)).sub(vec3(0, flash.greaterThan(0.5).select(float(0), float(7)), 0));
      much = much.mul(float(0.5).mul(float(0.12).add(float(1).sub(low.min(1)).pow(4).mul(0.88))));
      wide = wide.mul(flash.greaterThan(0.5).select(float(1), float(1.7)));
      alive = alive.and(cameraPosition.y.greaterThanEqual(WATER + 0.3));
    }
    const va = cameraViewMatrix.mul(vec4(a, 1)),
      vb = cameraViewMatrix.mul(vec4(b, 1)),
      along = va.xy.div(va.z.negate()).sub(vb.xy.div(vb.z.negate())),
      far = va.xyz.length(),
      fine = far.mul(dot).mul(1.15).max(1e-6),
      thick = wide.max(fine),
      run = along.length(),
      dir = run.greaterThan(0.00001).select(along.div(run), vec2(0, 1)),
      across = vec2(dir.y, dir.x.negate()),
      top = starPos.y.greaterThan(0),
      v = top.select(va, vb),
      end = top.select(float(1), float(-1)),
      spread = across
        .mul(starPos.x)
        .mul(2)
        .add(dir.mul(end))
        .mul(thick)
        .mul(flash.greaterThan(0.5).select(float(1), float(1.4))),
      clip0 = cameraProjectionMatrix.mul(vec4(v.x.add(spread.x), v.y.add(spread.y), v.z, v.w)),
      glow = tint.mul(much).mul(float(0.55).add(wide.div(fine).mul(0.45)).min(1));
    alive = alive.and(va.z.lessThanEqual(-1)).and(vb.z.lessThanEqual(-1));
    let clip = clip0;
    if (mirror) {
      const on = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(lies, 1)));
      clip = vec4(clip.x, clip.y, on.z.div(on.w).mul(clip.w), clip.w);
    }
    return { clip: alive.select(clip, vec4(2, 2, 2, 1)), glow, flash };
  },
  stars = (mirrored: boolean, shared: { uShow: F; uDot: F }): THREE.MeshBasicNodeMaterial => {
    const { clip, glow, flash } = sparkOf(mirrored, shared.uShow, shared.uDot),
      material = new THREE.MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        fog: false,
      }),
      at2 = varying(starPos.xy.mul(2)),
      vGlow = varying(vec4(glow, flash)),
      d = at2.x.abs(),
      side = float(1).sub(d).max(0),
      round1 = float(1).sub(at2.dot(at2)).max(0),
      s = at2.y.mul(0.5).add(0.5),
      trail = side
        .mul(side)
        .mul(mix(float(0.12), float(1), s.mul(s)))
        .mul(float(1).sub(smoothstep(0.86, 1, s)))
        .mul(smoothstep(0, 0.1, s)),
      r4 = round1.pow(4),
      c = vGlow.xyz.mul(mix(trail.mul(2.2), r4.mul(0.45), vGlow.w)),
      alpha = float(1).sub(vGlow.w).mul(c.r.max(c.g).max(c.b).mul(2.5).min(1)),
      keep = step(0.002, alpha.add(vGlow.w.mul(r4)));
    material.vertexNode = clip as unknown as Node<"vec4">;
    material.colorNode = c.mul(keep);
    material.opacityNode = alpha.mul(keep);
    return material;
  };
const lights = (scene: THREE.Object3D) => {
  const fill = whole(scene).getObjectByProperty("isHemisphereLight", true) as THREE.HemisphereLight | undefined,
    base = new THREE.Color(),
    low = new THREE.Color(),
    laid = new THREE.Color(-1, -1, -1),
    sum = new THREE.Color();
  return (flash: THREE.Color): void => {
    if (!fill) return;
    if (!fill.color.equals(laid)) {
      base.copy(fill.color);
      low.copy(fill.groundColor);
    }
    const much = 1 / Math.max(0.05, fill.intensity);
    fill.color.copy(base).add(sum.copy(flash).multiplyScalar(much));
    fill.groundColor.copy(low).add(sum.multiplyScalar(0.35));
    laid.copy(fill.color);
  };
};
const booms = () => {
  const own = sounds(),
    heard = new Set<string>(),
    { play, tone, rush } = own;
  const from = (s: Shell, high: number): { left: number; far: number; reach: number } => {
    const { x, y, z } = uni.uMe.value;
    return {
      left: Math.sin(Math.atan2(s.y - y, s.x - x) - me.look),
      far: Math.hypot(s.x - x, s.y - y, high - z),
      reach: 520,
    };
  };
  const once = (key: string, job: () => void): void => {
    if (!heard.has(key)) {
      heard.add(key);
      job();
    }
  };
  return {
    begins: (): void => {
      heard.clear();
    },
    hears: (s: Shell, t: number): void => {
      once(`${s.leaves} ${s.x}`, () => {
        const way = from(s, WATER),
          late = way.far / SPEED;
        if (way.far < FAR && t - s.leaves < 0.5)
          play((c) => {
            tone(c, 0.5, 0.25, 90, 42, "sine", way, late);
            rush(c, 0.3, 0.22, 700, 160, way, late);
          });
      });
      if (t < s.opens) return;
      once(`${s.opens} ${s.x}`, () => {
        const way = from(s, s.high),
          late = way.far / SPEED;
        if (way.far > FAR * 2 || t - s.opens > 0.5) return;
        play((c) => {
          tone(c, 1.2 * s.size, 0.9, 74, 26, "sine", way, late);
          rush(c, 1.3 * s.size, 0.75, 1500, 70, way, late);
          rush(c, 0.4 * s.size, 1.6, 320, 50, way, late + 0.42 + s.seed * 0.3);
          if (s.kind === "crackle")
            for (let k = 0; k < 16; k += 1)
              rush(c, 0.22, 0.05, 7000, 2600, way, late + 1.3 + ((k * 0.618 + s.seed) % 1) * 1.5);
        });
      });
    },
  };
};
export const fireworks = async (scene: THREE.Object3D) => {
  const g = new THREE.InstancedBufferGeometry(),
    sheet = new THREE.PlaneGeometry(1, 1),
    row = (name: string, size: number): THREE.InstancedBufferAttribute => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(SLOTS * size), size, false, STARS).setUsage(
        THREE.DynamicDrawUsage,
      );
      g.setAttribute(name, a);
      return a;
    };
  g.index = sheet.index;
  g.setAttribute("position", sheet.attributes.position);
  const spot = row("spot", 4),
    look = row("look", 4),
    from = row("from", 3),
    to = row("to", 3),
    shared = { uShow: uniform(0), uDot: uniform(0.0017) },
    above = new THREE.Mesh(g, stars(false, shared)),
    below = new THREE.Mesh(g, stars(true, shared)),
    flash = new THREE.Color(),
    tint = new THREE.Color(),
    lit = lights(scene),
    sound = booms();
  Object.assign(above, { frustumCulled: false, visible: false, renderOrder: 9.8, name: "fireworks" });
  Object.assign(below, { frustumCulled: false, visible: false, renderOrder: 9.7, name: "fireworks in the water" });
  g.instanceCount = SWARM;
  await onChip()?.compileAsync(new THREE.Group().add(above, below), new THREE.PerspectiveCamera(), whole(scene));
  scene.add(above, below);
  let on = false;
  return (t: number | null): Spot | null => {
    const all = t === null ? [] : inAir(t).slice(0, SLOTS);
    above.visible = below.visible = all.length > 0;
    flash.setRGB(0, 0, 0);
    if (t !== null && !on) sound.begins();
    all.forEach((s, k) => {
      spot.setXYZW(k, s.x, s.high, -s.y, s.opens);
      look.setXYZW(k, KINDS.indexOf(s.kind), s.size, s.seed, s.opens - s.leaves);
      from.setXYZ(k, ...s.from);
      to.setXYZ(k, ...s.to);
      const far = Math.hypot(s.x - uni.uMe.value.x, s.y - uni.uMe.value.y);
      flash.add(tint.setRGB(...s.from).multiplyScalar((0.9 * shines(s, t!)) / (1 + (far / 900) ** 2)));
      sound.hears(s, t!);
    });
    if (t !== null || on) lit(flash.multiplyScalar(1 / (1 + 0.5 * Math.max(flash.r, flash.g, flash.b))));
    on = t !== null;
    if (!all.length) return t === null ? null : over();
    shared.uShow.value = t!;
    shared.uDot.value = 1.349 / innerHeight;
    g.instanceCount = all.length * STARS;
    for (const a of [spot, look, from, to]) a.needsUpdate = true;
    return over();
  };
};
