import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { TODAY as PLAIN_STREETS, SOLAR } from "../../../base/city-styles/city.ts";
import { family, type Variant } from "../../../base/contracts/material-looks.ts";
import { dice, hash } from "../../../base/core/hash-noise.ts";
import { HALF, uni } from "../../../base/core/runtime-globals.ts";
import rules from "../../../base/drawing/screen-size-limits.json" with { type: "json" };
import { drawnHigh, shareOf } from "../../../base/drawing/screen-size-limits.ts";
import { named } from "../../../base/drawing/shader-nodes/material-names.ts";
import { dreamless } from "../../../base/drawing/wave.ts";
import { pictured, TURN } from "../../ground/city-blocks/visibility-culling.ts";
import { onlyDreamt, shrubReach, shrubs } from "./bare-trees.ts";
import type { Sod } from "./ground-cover.ts";
import { lean, seat, steep } from "./ground-sampling.ts";
import { tiles } from "./leaf-tiles.ts";
import { Bed, plain, ROW } from "./plant-beds.ts";
import { holdOn, type Wall } from "./plant-collision-walls.ts";
import { KINDS } from "./tree-kinds.ts";

type V3 = THREE.Vector3;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type P4 = [kind: number, open: number, sway: number, phase: number];
type Open = (p: V3) => number;
export const SHRUBS = [
  "shrub",
  "lilac",
  "dogwood",
  "column",
  "mound",
  "cedar",
  "box",
  "plume",
  "reed",
  "bloom",
  "cover",
  "climber",
  "sapling",
  "willow",
  "planter",
  "spruce",
] as const;
type Shrub = (typeof SHRUBS)[number];
const at = (name: Shrub) => SHRUBS.indexOf(name),
  BYTES = 9,
  DREAM = 1,
  TODAY = 2,
  HOME = 0.3,
  CIVIC = 0.4;
const SWAP = [11, 13, 15],
  AFAR = [60, 64, 68],
  EDGE = shrubs.reach,
  CAST = 48,
  STEP = 1.2,
  YOUNG = ["birch", "maple", "bloom", "linden", "spruce", "bloom"] as const;
export type Plot = { rows: Float32Array; count: number; x: number; y: number };
type Where = { deep?: number; turn?: number; only?: "solarpunk" | "today"; gx?: number; gy?: number };
export type Spot = { kind: Shrub; x: number; y: number; z: number; high: number; wide: number } & Where;
export const guests = new Set<Plot>();
const depthOf = (deep: number): number => Math.min(0.99, deep / 8);
const row = (s: Spot, born: number) => {
  const turn = lean(-(s.turn ?? 0), s.gx ?? 0, s.gy ?? 0);
  const kind = at(s.kind) + (s.only === SOLAR ? 16 : s.only === PLAIN_STREETS ? 32 : 0) + depthOf(s.deep ?? s.wide);
  return [s.x, s.y, s.z, s.high, s.wide, turn, kind, born];
};
export const plotOf = (x: number, y: number, spots: Spot[], born = 0): Plot => ({
  x,
  y,
  count: spots.length,
  rows: new Float32Array(spots.flatMap((s) => row(s, born))),
});
export const parse = (
  code: string,
  born: number,
  x0: number,
  y0: number,
  sod: Sod,
  walls: readonly Wall[] = [],
): { plot: Plot; trees: number[]; sort: number[] } => {
  const bytes = Uint8Array.from(atob(code), (c) => c.charCodeAt(0));
  const many = Math.floor(bytes.length / BYTES),
    view = new DataView(bytes.buffer);
  const rows = new Float32Array(many * ROW),
    trees: number[] = [],
    sort: number[] = [];
  let used = 0;
  for (let k = 0; k < many; k += 1) {
    const o = k * BYTES,
      u = view.getUint16(o, true) / 512,
      v = view.getUint16(o + 2, true) / 512;
    const high = bytes[o + 4] / 28,
      wide = bytes[o + 5] / 24,
      deep = bytes[o + 6] / 24;
    const turn = (bytes[o + 7] / 256) * Math.PI * 2,
      kind = bytes[o + 8] & 31,
      when = bytes[o + 8] >> 5;
    const x = x0 + u,
      y = y0 + v,
      tree = kind === at("sapling") || kind === at("willow");
    const sit = seat(sod, u, v, tree ? 0.3 : wide * 0.45),
      ground = sit.z;
    if (steep(sit)) continue;
    if (kind === at("climber")) {
      const hold = when === DREAM ? null : holdOn(walls, x, y, wide, high);
      if (hold) {
        const leanAt = lean(-hold.turn, (hold.bay - 3) / 1.6, (hold.storey - 3.5) / 1.6);
        const kd = kind + TODAY * 16 + (hold.civic ? CIVIC : HOME) / 8;
        rows.set([hold.x, hold.y, ground, hold.high, hold.wide, leanAt, kd, born], used++ * ROW);
      }
      continue;
    }
    if (tree) {
      trees.push(x, y, ground, high, wide, when === DREAM ? 1 : 0);
      const kindOf = kind === at("willow") ? "willow" : YOUNG[Math.floor(hash(x * 1.9, y * 2.7) * YOUNG.length)];
      sort.push(KINDS.indexOf(kindOf) + 1);
      continue;
    }
    const leanAt = lean(-turn, sit.gx, sit.gy),
      kd = kind + when * 16 + depthOf(deep);
    rows.set([x, y, ground, high, wide, leanAt, kd, born], used * ROW);
    used += 1;
  }
  return { plot: { rows: rows.slice(0, used * ROW), count: used, x: x0 + HALF, y: y0 + HALF }, trees, sort };
};
const CORE = 0,
  CARD = 1,
  SPRAY = 1.25,
  STEM = 2,
  BLADE = 3;
class Shape {
  spot: number[] = [];
  normal: number[] = [];
  uv: number[] = [];
  part: number[] = [];
  index: number[] = [];
  corner(p: V3, n: V3, u: number, v: number, part: P4) {
    this.spot.push(...p.toArray());
    this.normal.push(...n.toArray());
    this.uv.push(u, v);
    this.part.push(...part);
    return this.spot.length / 3 - 1;
  }
  card(mid: V3, side: V3, up: V3, out: V3, open: Open, sway: number, phase: number) {
    const at = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([x, y]) => {
      const p = mid.clone().addScaledVector(side, x).addScaledVector(up, y);
      const n = p
        .clone()
        .sub(V(0, 0.3, 0))
        .normalize()
        .lerp(out, 0.5)
        .normalize();
      return this.corner(p, n, (x + 1) / 2, (y + 1) / 2, [CARD, open(p), sway, phase]);
    });
    this.index.push(at[0], at[1], at[2], at[0], at[2], at[3]);
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.spot, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("part", new THREE.Float32BufferAttribute(this.part, 4));
    return g.setIndex(this.index);
  }
}
const LOBES = [
  [0.02, 0.0, 0.31, 1],
  [0.21, 0.09, 0.26, 0.76],
  [-0.18, 0.17, 0.27, 0.86],
  [0.05, -0.23, 0.25, 0.66],
  [-0.23, -0.12, 0.24, 0.56],
];
const within = ([x, z, r, h]: number[], p: V3) =>
  Math.hypot((p.x - x) / r, (p.z - z) / r, (p.y - h * 0.46) / (h * 0.54));
const ROUND = [[0.0, 0.0, 0.42, 0.96]];
const bush = (set: number[][], cards: number, size: number, around: number, up: number, stems: number) => {
  const s = new Shape(),
    r = dice(around * 7 + cards),
    total = set.reduce((n, l) => n + l[2] * l[3], 0);
  const skin = ([x, z, wide, h]: number[], a: number, t: number, k: number) => {
    const lump = 1 + 0.1 * Math.sin(a * 3 + t * 5 + x * 40) + 0.07 * Math.sin(a * 5 - t * 9);
    const e = t * 2.55 - 0.98,
      cx = Math.cos(a) * Math.cos(e) * wide * lump * k,
      cz = Math.sin(a) * Math.cos(e) * wide * lump * k;
    return V(x + cx, Math.max(0, h * 0.46 + Math.sin(e) * h * 0.54 * k), z + cz);
  };
  const dim = (p: V3, own: number) => {
    const crease = set.reduce((d, l, k) => (k === own ? d : Math.min(d, within(l, p))), 9);
    const shape = THREE.MathUtils.clamp(0.26 + 0.78 * p.y + 0.3 * Math.hypot(p.x, p.z), 0.2, 1);
    return shape * (0.55 + 0.45 * THREE.MathUtils.smoothstep(crease, 0.95, 1.4));
  };
  const face = (p: V3, l: number[]) => {
    const off = V(l[0] * 0.75, l[3] * 0.3, l[1] * 0.75);
    return p.clone().sub(off).normalize();
  };
  set.forEach((l, own) => {
    const from = s.spot.length / 3;
    for (let j = 0; j <= up; j += 1)
      for (let i = 0; i <= around; i += 1) {
        const p = skin(l, (i / around) * Math.PI * 2, j / up, 0.8);
        s.corner(p, face(p, l), (i / around) * l[2] * 2, (j / up) * l[3], [CORE, dim(p, own) * 0.62, 0, 0]);
      }
    for (let j = 0; j < up; j += 1)
      for (let i = 0; i < around; i += 1) {
        const o = from + j * (around + 1) + i;
        s.index.push(o, o + around + 1, o + 1, o + 1, o + around + 1, o + around + 2);
      }
    const many = Math.round((cards * l[2] * l[3]) / total);
    for (let k = 0; k < many; k += 1) {
      const t = 0.1 + 0.88 * Math.pow((k + 0.5) / many, 0.85),
        mid = skin(l, k * 2.39996 + own, t, 0.9);
      if (set.some((q, n) => n !== own && within(q, mid) < 0.8)) continue;
      const out = face(mid, l),
        shoot = r() < 0.22 ? 1.35 : 1;
      const off = V(r() - 0.5, r() * 0.7, r() - 0.5).multiplyScalar(1.3);
      const flat = out.clone().add(off).normalize();
      const side = V(0, 1, 0).cross(flat).normalize(),
        lift = flat.clone().cross(side),
        big = size * (0.7 + 0.6 * r());
      if (shoot > 1) mid.addScaledVector(out, size * 0.45);
      const sd = side.multiplyScalar(big),
        lt = lift.multiplyScalar(big * shoot);
      s.card(mid, sd, lt, out, (p) => dim(p, own), 0.4 + 0.6 * t, r());
    }
  });
  for (let k = 0; k < stems; k += 1) {
    const a = k * 2.39996 + r(),
      lean = 0.12 + 0.36 * Math.sqrt((k + 0.5) / stems),
      tall = 0.72 + 0.32 * r() - lean * 0.3;
    const foot = V(Math.cos(a) * 0.09, 0, Math.sin(a) * 0.09);
    const knee = V(Math.cos(a) * lean * 0.45, tall * 0.5, Math.sin(a) * lean * 0.45);
    const tip = V(Math.cos(a + 0.2) * lean, tall, Math.sin(a + 0.2) * lean);
    const paths = [[foot, knee, tip]];
    if (stems > 8) {
      const q = knee
        .clone()
        .lerp(tip, 0.6)
        .add(V(Math.cos(a + 1.6) * 0.09, 0.04, Math.sin(a + 1.6) * 0.09));
      const end = tip.clone().add(V(Math.cos(a + 1.5) * 0.15, -0.06 - 0.1 * r(), Math.sin(a + 1.5) * 0.15));
      paths.push([knee, q, end]);
    }
    for (const line of paths)
      for (const turn of stems > 8 ? [0, 1.571] : [0.8]) {
        const side = V(Math.cos(a + turn), 0, Math.sin(a + turn));
        const dir = V(-side.z, 0.35, side.x).normalize(),
          o = s.spot.length / 3;
        line.forEach((p, j) => {
          for (const x of [-1, 1]) s.corner(p, dir, x, j / 2, [STEM, 0.55 + 0.45 * p.y, 0.3 * p.y, 0]);
        });
        for (let j = 0; j < 2; j += 1)
          s.index.push(o + j * 2, o + j * 2 + 1, o + j * 2 + 2, o + j * 2 + 1, o + j * 2 + 3, o + j * 2 + 2);
      }
  }
  return s.done();
};
const grown = async () => {
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/trees/bush.glb");
  const piece = (name: string, kind: number) => {
    const g = plain(scene.getObjectByName(name) as THREE.Mesh);
    const { position: p, normal: n, color: c } = g.attributes,
      many = p.count;
    const part = new Float32Array(many * 4),
      uv = new Float32Array(many * 2),
      way = new Float32Array(many * 3);
    for (let k = 0; k < many; k += 1) {
      const y = p.getY(k);
      way.set([n.getX(k), n.getY(k), n.getZ(k)], k * 3);
      if (kind !== STEM) uv.set([g.attributes.uv.getX(k), g.attributes.uv.getY(k)], k * 2);
      part.set(
        kind === STEM ? [STEM, 0.35 + 0.5 * y, 0.3 * y, 0] : [kind, c.getX(k), 0.25 + 0.5 * y, c.getZ(k)],
        k * 4,
      );
    }
    g.setAttribute("part", new THREE.BufferAttribute(part, 4));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setAttribute("normal", new THREE.BufferAttribute(way, 3));
    g.deleteAttribute("color");
    return g;
  };
  return {
    near: mergeGeometries([bush(LOBES.slice(0, 3), 0, 0.1, 6, 3, 0), piece("near", SPRAY), piece("bark", STEM)]),
    middle: mergeGeometries([bush(ROUND, 0, 0.1, 6, 3, 4), piece("middle", CARD)]),
  };
};
const hedge = (cards: number, size: number, cuts: number) => {
  const s = new Shape(),
    r = dice(cards + 3);
  const face = (o: V3, u: V3, w: V3, n: V3, nu: number, nw: number) => {
    const from = s.spot.length / 3;
    for (let j = 0; j <= nw; j += 1)
      for (let i = 0; i <= nu; i += 1) {
        const p = o
          .clone()
          .addScaledVector(u, i / nu)
          .addScaledVector(w, j / nw);
        const dir = n
          .clone()
          .add(V(p.x * 0.3 * Math.abs(n.y), (p.y - 0.5) * 0.5, p.z * 0.6))
          .normalize();
        s.corner(p, dir, 0, 0, [CORE, 0.3 + 0.7 * p.y, 0, Math.abs(n.y) > 0.5 ? 3 : Math.abs(n.x) > 0.5 ? 2 : 1]);
      }
    for (let j = 0; j < nw; j += 1)
      for (let i = 0; i < nu; i += 1) {
        const a = from + j * (nu + 1) + i;
        s.index.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1);
      }
  };
  face(V(-0.5, 0, 0.5), V(1, 0, 0), V(0, 1, 0), V(0, 0, 1), cuts, 2);
  face(V(0.5, 0, -0.5), V(-1, 0, 0), V(0, 1, 0), V(0, 0, -1), cuts, 2);
  face(V(0.5, 0, 0.5), V(0, 0, -1), V(0, 1, 0), V(1, 0, 0), 1, 2);
  face(V(-0.5, 0, -0.5), V(0, 0, 1), V(0, 1, 0), V(-1, 0, 0), 1, 2);
  face(V(-0.5, 1, 0.5), V(1, 0, 0), V(0, 0, -1), V(0, 1, 0), cuts, 1);
  for (let k = 0; k < cards; k += 1) {
    const x = (k + 0.5 * r()) / cards - 0.48,
      which = k % 4,
      a = r() * 6.283;
    const mid = which < 2 ? V(x, 0.96, (r() - 0.5) * 0.9) : V(x, 0.2 + 0.7 * r(), which === 2 ? 0.5 : -0.5);
    const out = which < 2 ? V(0, 1, 0) : V(0, 0.2, which === 2 ? 1 : -1);
    const sd = V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(size),
      lt = V(0, 1, 0).multiplyScalar(size);
    s.card(mid, sd, lt, out, () => 0.9, 0.3, r());
  }
  return s.done();
};
const tuft = () => {
  const s = new Shape();
  for (let k = 0; k < 5; k += 1) {
    const a = k * 1.2566 + 0.3,
      side = V(Math.cos(a), 0, Math.sin(a));
    const out = V(-Math.sin(a), 0, Math.cos(a)),
      o = s.spot.length / 3;
    for (const [h, lean] of [
      [0, 0],
      [0.55, 0.03],
      [1, 0.14],
    ])
      for (const x of [-1, 1]) {
        const p = side
          .clone()
          .multiplyScalar(x * 0.5)
          .addScaledVector(out, lean)
          .setY(h);
        const n = V(side.x * x * 0.4 + out.x * 0.3, 0.85, side.z * x * 0.4 + out.z * 0.3).normalize();
        s.corner(p, n, (k % 2 ? -x : x) / 2 + 0.5, h, [BLADE, 0.32 + 0.75 * h, h * h, 0]);
      }
    for (let j = 0; j < 2; j += 1)
      s.index.push(o + j * 2, o + j * 2 + 1, o + j * 2 + 3, o + j * 2, o + j * 2 + 3, o + j * 2 + 2);
  }
  return s.done();
};
const panel = () => {
  const s = new Shape(),
    r = dice(91),
    out = V(0, 0.25, 1).normalize();
  const tops = Array.from({ length: 9 }, (_, k) => (k % 2 ? 0.42 : 0.76) + 0.24 * r() - 0.03 * Math.abs(k - 4));
  const along = (k: number, h: number) =>
    ((k - 4) / 4) * (0.05 + 0.4 * Math.sqrt(h / tops[k]) * (1 - 0.45 * h * h)) + 0.03 * Math.sin(h * 11 + k * 1.7);
  for (let k = 0; k < 9; k += 1) {
    const top = tops[k],
      o = s.spot.length / 3;
    for (let j = 0; j <= 5; j += 1) {
      const h = (j / 5) * top,
        x = along(k, h);
      for (const e of [-1, 1]) s.corner(V(x, h, 0.12), out, e, j / 5, [STEM, 0.8, 0, 0]);
    }
    for (let j = 0; j < 5; j += 1)
      s.index.push(o + j * 2, o + j * 2 + 1, o + j * 2 + 2, o + j * 2 + 1, o + j * 2 + 3, o + j * 2 + 2);
  }
  for (let k = 0; k < 216; k += 1) {
    const own = k % 9,
      up1 = (Math.floor(k / 9) + 0.2 + 0.7 * r()) / 24,
      h = tops[own] * up1,
      leaf = 0.072 - 0.042 * up1;
    const x = along(own, h) + (r() - 0.5) * (0.15 - 0.09 * up1),
      a = (r() - 0.5) * 2.4,
      tilt = (r() - 0.5) * 0.35;
    const side = V(Math.cos(a), Math.sin(a) * 0.55, tilt),
      up = V(-Math.sin(a), Math.cos(a) * 0.55, 0.12);
    const sd = side.multiplyScalar(leaf),
      lt = up.multiplyScalar(leaf);
    s.card(V(x, h, 0.15 + 0.7 * r()), sd, lt, out, () => 0.62 + 0.4 * r(), 0.2, r());
  }
  return s.done();
};
const fades = (from: number[] | null, to: number[] | null) => ({
  NEARBY: from ? "0.0" : "1.0",
  WARP: from ? "vec2(2.7, 0.36)" : "vec2(1.3, 0.22)",
  FADE_IN: from ? `vec2(${from[0].toFixed(1)}, ${from[1].toFixed(1)})` : "vec2(-2.0, -1.0)",
  FADE_OUT: to ? `vec2(${to[1].toFixed(1)}, ${to[2].toFixed(1)})` : "vec2(1e6, 2e6)",
});
const material = (leaves: THREE.Texture, variant: Variant<"shrub">, from: number[] | null, to: number[] | null) => {
  const m = named(family("shrub", variant), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, alphaTest: 0.4 }));
  m.defines = fades(from, to);
  m.userData.told = { leaves: { value: leaves } };
  return m;
};
const BED = ["near", "far", "wall", "wallFar", "speck", "blades", "vines", "shade", "wallShade"] as const;
type Beds = Record<(typeof BED)[number], Bed>;
const build = async (scene: THREE.Scene): Promise<Beds> => {
  const leaves = (await tiles()) as THREE.Texture;
  const near = material(leaves, "near", null, SWAP),
    far = material(leaves, "far", SWAP, null);
  const middle = material(leaves, "middle", SWAP, AFAR),
    speck = material(leaves, "speck", AFAR, null);
  const all = material(leaves, "all", null, null),
    simple = bush(LOBES.slice(0, 3), 24, 0.17, 5, 2, 5);
  const { near: twigs, middle: clumps } = await grown(),
    block = hedge(9, 0.17, 1);
  const told = { told: { leaves: { value: leaves } } };
  const depth = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
  });
  const dark = named(family("shrub", "shade"), depth);
  dark.defines = fades(null, null);
  dark.userData.told = told.told;
  const hidden = Object.assign(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), {
    userData: told,
  });
  const seen = (room: number, g: THREE.BufferGeometry, m: THREE.Material) =>
    new Bed(scene, room, [[g, m, null]], "seen", true);
  const cast = (room: number, g: THREE.BufferGeometry) => new Bed(scene, room, [[g, hidden, dark]], "shadow", false);
  return {
    near: seen(900, twigs, near),
    far: seen(4000, clumps, middle),
    speck: seen(9000, bush(ROUND, 10, 0.27, 5, 2, 2), speck),
    wall: seen(400, hedge(64, 0.11, 5), near),
    wallFar: seen(2500, block, far),
    blades: seen(6000, tuft(), all),
    vines: seen(900, panel(), all),
    shade: cast(2600, simple),
    wallShade: cast(700, block),
  };
};
export const shrubObject = async (kind: string, high: number, wide: number): Promise<THREE.Mesh> => {
  const index = at(kind as Shrub);
  if (index < 0) throw new Error(`no shrub ${kind}`);
  const leaves = await tiles();
  let g: THREE.BufferGeometry;
  if (kind === "plume" || kind === "reed") g = tuft();
  else if (kind === "climber") g = panel();
  else if (kind === "cedar" || kind === "box" || kind === "planter") g = hedge(14, 0.13, 4);
  else g = (await grown()).near.clone();
  const n = g.getAttribute("position").count,
    tree = new Float32Array(n * 4),
    mark = new Float32Array(n * 4),
    row = [0, 0, 0, high],
    code = [wide, 0, index + depthOf(wide), 0];
  for (let k = 0; k < n; k += 1) {
    tree.set(row, k * 4);
    mark.set(code, k * 4);
  }
  g.setAttribute("tree", new THREE.BufferAttribute(tree, 4));
  g.setAttribute("kind", new THREE.BufferAttribute(mark, 4));
  const mesh = new THREE.Mesh(g, material(leaves, "all", null, null));
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.userData.stand = (x: number, y: number, z: number): void => {
    for (let k = 0; k < n; k += 1) tree.set([x, y, z], k * 4);
    g.getAttribute("tree").needsUpdate = true;
  };
  return mesh;
};
let beds: Beds | null = null,
  last = { x: 1e9, y: 1e9, z: 0, sx: 1e9, sy: 1e9, today: false, nearer: 0, wide: 0, plots: [] as Plot[] };
const view = new THREE.Frustum(),
  both = new THREE.Matrix4(),
  ball = new THREE.Sphere(),
  way = new THREE.Vector3(),
  faced = new THREE.Vector3();
export const bushes = (scene: THREE.Scene) =>
  build(scene).then(
    (b) => (beds = b),
    (e) => console.error("no shrubs", e),
  );
export const tend = (
  plots: Iterable<Plot | null>,
  shadow: { x: number; y: number; r: number },
  camera: THREE.PerspectiveCamera,
) => {
  if (!beds) return;
  const eye = uni.uMe.value,
    today = dreamless(uni.uWave.value),
    nearer = shareOf(rules.plants, drawnHigh()),
    [swap, afar] = [SWAP, AFAR].map((l) => l.map((v) => v * nearer)),
    close = last.plots,
    wide = camera.projectionMatrix.elements[0];
  camera.getWorldDirection(way);
  let n = 0,
    same = true;
  const take = (p: Plot | null): void => {
    if (!p || Math.hypot(p.x - eye.x, p.y - eye.y) >= EDGE + 92) return;
    if (close[n] !== p) {
      close[n] = p;
      same = false;
    }
    n += 1;
  };
  for (const p of plots) take(p);
  guests.forEach(take);
  if (close.length !== n) {
    close.length = n;
    same = false;
  }
  if (
    Math.hypot(eye.x - last.x, eye.y - last.y, eye.z - last.z) < STEP &&
    Math.hypot(shadow.x - last.sx, shadow.y - last.sy) < 4 &&
    same &&
    today === last.today &&
    nearer === last.nearer &&
    wide === last.wide &&
    way.dot(faced) > TURN
  )
    return;
  last = { x: eye.x, y: eye.y, z: eye.z, sx: shadow.x, sy: shadow.y, today, nearer, wide, plots: close };
  faced.copy(way);
  view.setFromProjectionMatrix(both.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const all = Object.values(beds) as Bed[],
    { near, far, wall, wallFar, speck, blades, vines, shade, wallShade } = beds;
  const CEDAR = at("cedar"),
    BOX = at("box"),
    PLUME = at("plume"),
    REED = at("reed"),
    CLIMBER = at("climber"),
    PLANTER = at("planter");
  const inSight = (r: Float32Array, s: number): boolean => {
    ball.center.set(r[s], r[s + 2] + r[s + 3] * 0.5, -r[s + 1]);
    ball.radius = Math.hypot(r[s + 3], r[s + 4]);
    return pictured(ball, view.planes, camera.position, STEP);
  };
  for (const b of all) b.count = 0;
  for (const p of close)
    for (let k = 0; k < p.count; k += 1) {
      const s = k * ROW,
        r = p.rows,
        high = r[s + 3];
      const d = Math.hypot(r[s] - eye.x, r[s + 1] - eye.y, r[s + 2] + high * 0.5 - eye.z);
      if (d > shrubReach(high) + STEP || (today && onlyDreamt(r[s + 6]))) continue;
      const kind = Math.floor(r[s + 6]) % 16,
        straight = kind === CEDAR || kind === BOX || kind === PLANTER;
      const put = (b: Bed) => b.copy(r, k),
        seen = inSight(r, s);
      if (kind === PLUME || kind === REED) seen && put(blades);
      else if (kind === CLIMBER) seen && put(vines);
      else if (seen) {
        if (d < swap[2] + STEP) put(straight ? wall : near);
        if (d > swap[0] - STEP && (straight || d < afar[2] + STEP)) put(straight ? wallFar : far);
        if (!straight && d > afar[0] - STEP) put(speck);
      }
      if (
        d < CAST &&
        kind !== CLIMBER &&
        kind !== PLUME &&
        kind !== REED &&
        Math.hypot(r[s] - shadow.x, r[s + 1] - shadow.y) < shadow.r + 6
      )
        put(straight ? wallShade : shade);
    }
  for (const b of all) b.close();
};
