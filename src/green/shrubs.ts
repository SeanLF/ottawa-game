import { dice, hash } from "../core/chance.ts";
import { SOLAR, TODAY as PLAIN_STREETS } from "../cities/city";
import { family, type Variant } from "../contracts/material-looks.ts";
import { named } from "../draw/blocks/named.ts";
import * as THREE from "three";
import { HALF, uni } from "../core/core";
import { Bed, ROW, plain } from "./common";
import { lean, seat, steep } from "./ground";
import { KINDS, SHRUBS, type Shrub } from "./kinds";
import { BLADE, CARD, CORE, Shape, SPRAY, STEM } from "./shape.ts";
import { hedge, hedges } from "./hedge.ts";
import type { Sod } from "./low";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { holdOn, type Wall } from "./wall";
import { tiles } from "./tiles";

type V3 = THREE.Vector3;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export { SHRUBS };

const at = (name: Shrub) => SHRUBS.indexOf(name),
  BYTES = 9,
  DREAM = 1,
  TODAY = 2,
  HOME = 0.3,
  CIVIC = 0.4;
const SWAP = [11, 13, 15],
  AFAR = [60, 64, 68],
  EDGE = 200,
  SEEN = [70, 65],
  CAST = 48,
  STEP = 1.2,
  YOUNG = ["birch", "maple", "bloom", "linden", "spruce", "bloom"] as const;
export type Plot = { rows: Float32Array; count: number; x: number; y: number };
type Where = { deep?: number; turn?: number; only?: "solarpunk" | "today"; gx?: number; gy?: number };
export type Spot = { kind: Shrub; x: number; y: number; z: number; high: number; wide: number } & Where;
export const guests = new Set<Plot>();
const row = (s: Spot, born: number) => {
  const turn = lean(-(s.turn ?? 0), s.gx ?? 0, s.gy ?? 0);
  const kind =
    at(s.kind) + (s.only === SOLAR ? 16 : s.only === PLAIN_STREETS ? 32 : 0) + Math.min(0.99, (s.deep ?? s.wide) / 8);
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
      kd = kind + when * 16 + Math.min(0.99, deep / 8);
    rows.set([x, y, ground, high, wide, leanAt, kd, born], used * ROW);
    used += 1;
  }
  return { plot: { rows: rows.slice(0, used * ROW), count: used, x: x0 + HALF, y: y0 + HALF }, trees, sort };
};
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
      s.card(mid, sd, lt, out, [(p) => dim(p, own), 0.4 + 0.6 * t, r()]);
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
    s.card(V(x, h, 0.15 + 0.7 * r()), sd, lt, out, [() => 0.62 + 0.4 * r(), 0.2, r()]);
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
  const m = named(
    family("shrub", variant),
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, alphaTest: 0.4, alphaToCoverage: true }),
  );
  m.defines = fades(from, to);
  m.userData.told = { leaves: { value: leaves } };
  return m;
};
const BED = ["near", "far", "speck", "blades", "vines", "shade"] as const;
type HedgeBeds = { near: Bed; far: Bed; shade: Bed };
type Beds = Record<(typeof BED)[number], Bed> & { walls: Record<string, HedgeBeds> };
const build = async (scene: THREE.Scene): Promise<Beds> => {
  const leaves = (await tiles()) as THREE.Texture;
  const near = material(leaves, "near", null, SWAP),
    far = material(leaves, "far", SWAP, null);
  const middle = material(leaves, "middle", SWAP, AFAR),
    speck = material(leaves, "speck", AFAR, null);
  const all = material(leaves, "all", null, null),
    simple = bush(LOBES.slice(0, 3), 24, 0.17, 5, 2, 5);
  const { near: twigs, middle: clumps } = await grown();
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
  const walls = Object.fromEntries(
    hedges.map((row) => {
      const low = hedge(row),
        high = hedge(row, true);
      return [row.kind, { near: seen(500, low, near), far: seen(900, high, far), shade: cast(250, high) }];
    }),
  );
  return {
    near: seen(900, twigs, near),
    far: seen(4000, clumps, middle),
    speck: seen(9000, bush(ROUND, 10, 0.27, 5, 2, 2), speck),
    blades: seen(6000, tuft(), all),
    vines: seen(900, panel(), all),
    shade: cast(2600, simple),
    walls,
  };
};
let beds: Beds | null = null,
  last = { x: 1e9, y: 1e9, z: 0, sx: 1e9, sy: 1e9, plots: [] as Plot[] };
export const bushes = (scene: THREE.Scene) =>
  build(scene).then(
    (b) => (beds = b),
    (e) => console.error("no shrubs", e),
  );
export const tend = (plots: Iterable<Plot | null>, shadow: { x: number; y: number; r: number }) => {
  if (!beds) return;
  const store = beds,
    eye = uni.uMe.value,
    close = last.plots;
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
    same
  )
    return;
  last = { x: eye.x, y: eye.y, z: eye.z, sx: shadow.x, sy: shadow.y, plots: close };
  const all = [
      ...BED.map((name) => store[name]),
      ...Object.values(store.walls).flatMap((w) => [w.near, w.far, w.shade]),
    ],
    { near, far, speck, blades, vines, shade } = store;
  const CEDAR = at("cedar"),
    BOX = at("box"),
    PLUME = at("plume"),
    REED = at("reed"),
    CLIMBER = at("climber"),
    PLANTER = at("planter");
  for (const b of all) b.count = 0;
  for (const p of close)
    for (let k = 0; k < p.count; k += 1) {
      const s = k * ROW,
        r = p.rows,
        high = r[s + 3];
      const d = Math.hypot(r[s] - eye.x, r[s + 1] - eye.y, r[s + 2] + high * 0.5 - eye.z);
      if (d > Math.min(EDGE, SEEN[0] + SEEN[1] * high) + STEP) continue;
      const kind = Math.floor(r[s + 6]) % 16,
        straight = kind === CEDAR || kind === BOX || kind === PLANTER,
        wall = kind === CEDAR ? store.walls.cedar : kind === BOX ? store.walls.box : store.walls.planter;
      const put = (b: Bed) => {
        if (b.count < b.data.length / ROW) {
          b.data.set(r.subarray(s, s + ROW), b.count * ROW);
          b.count += 1;
        }
      };
      if (kind === PLUME || kind === REED) put(blades);
      else if (kind === CLIMBER) put(vines);
      else {
        if (d < SWAP[2] + STEP) put(straight ? wall.near : near);
        if (d > SWAP[0] - STEP && (straight || d < AFAR[2] + STEP)) put(straight ? wall.far : far);
        if (!straight && d > AFAR[0] - STEP) put(speck);
      }
      if (
        d < CAST &&
        kind !== CLIMBER &&
        kind !== PLUME &&
        kind !== REED &&
        Math.hypot(r[s] - shadow.x, r[s + 1] - shadow.y) < shadow.r + 6
      )
        put(straight ? wall.shade : shade);
    }
  for (const b of all) b.close();
};
