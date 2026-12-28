import { family, identified, type Variant } from "../contracts/material-looks.ts";
import { named } from "../draw/blocks/named.ts";
import { SOLAR, TODAY as PLAIN_STREETS } from "../cities/city";
import * as THREE from "three";
import { HALF, patch, uni } from "../core/core";
import { Bed, hash, parted, parting, ROW, season, shine, plain, thinned, world } from "./common";
import { lean, seat, steep, unlean } from "./ground";
import { KINDS } from "./kinds";
import type { Sod } from "./low";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { holdOn, type Wall } from "./wall";
import { TILES, TWIGS, type Tile, tiles } from "./tiles";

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
const at = (name: (typeof SHRUBS)[number]) => SHRUBS.indexOf(name),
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
export interface Plot {
  rows: Float32Array;
  count: number;
  x: number;
  y: number;
}
export interface Spot {
  kind: (typeof SHRUBS)[number];
  x: number;
  y: number;
  z: number;
  high: number;
  wide: number;
  deep?: number;
  turn?: number;
  only?: "solarpunk" | "today";
  gx?: number;
  gy?: number;
}
export const guests = new Set<Plot>();
const row = (s: Spot, born: number) => [
  s.x,
  s.y,
  s.z,
  s.high,
  s.wide,
  lean(-(s.turn ?? 0), s.gx ?? 0, s.gy ?? 0),
  at(s.kind) + (s.only === SOLAR ? 16 : s.only === PLAIN_STREETS ? 32 : 0) + Math.min(0.99, (s.deep ?? s.wide) / 8),
  born,
];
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
  const bytes = Uint8Array.from(atob(code), (c) => c.charCodeAt(0)),
    many = Math.floor(bytes.length / BYTES),
    view = new DataView(bytes.buffer),
    rows = new Float32Array(many * ROW),
    trees: number[] = [],
    sort: number[] = [];
  let used = 0;
  for (let k = 0; k < many; k += 1) {
    const o = k * BYTES,
      u = view.getUint16(o, true) / 512,
      v = view.getUint16(o + 2, true) / 512,
      high = bytes[o + 4] / 28,
      wide = bytes[o + 5] / 24,
      deep = bytes[o + 6] / 24,
      turn = (bytes[o + 7] / 256) * Math.PI * 2,
      kind = bytes[o + 8] & 31,
      when = bytes[o + 8] >> 5,
      x = x0 + u,
      y = y0 + v,
      tree = kind === at("sapling") || kind === at("willow"),
      sit = seat(sod, u, v, tree ? 0.3 : wide * 0.45),
      ground = sit.z;
    if (steep(sit)) continue;
    if (kind === at("climber")) {
      const hold = when === DREAM ? null : holdOn(walls, x, y, wide, high);
      if (hold)
        rows.set(
          [
            hold.x,
            hold.y,
            ground,
            hold.high,
            hold.wide,
            lean(-hold.turn, (hold.bay - 3) / 1.6, (hold.storey - 3.5) / 1.6),
            kind + TODAY * 16 + (hold.civic ? CIVIC : HOME) / 8,
            born,
          ],
          used++ * ROW,
        );
      continue;
    }
    if (tree) {
      trees.push(x, y, ground, high, wide, when === DREAM ? 1 : 0);
      sort.push(
        KINDS.indexOf(kind === at("willow") ? "willow" : YOUNG[Math.floor(hash(x * 1.9, y * 2.7) * YOUNG.length)]) + 1,
      );
      continue;
    }
    rows.set(
      [x, y, ground, high, wide, lean(-turn, sit.gx, sit.gy), kind + when * 16 + Math.min(0.99, deep / 8), born],
      used * ROW,
    );
    used += 1;
  }
  return { plot: { rows: rows.slice(0, used * ROW), count: used, x: x0 + HALF, y: y0 + HALF }, trees, sort };
};

const lots = (s: number) => () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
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
  corner(
    p: THREE.Vector3,
    n: THREE.Vector3,
    u: number,
    v: number,
    part: [kind: number, open: number, sway: number, phase: number],
  ) {
    this.spot.push(...p.toArray());
    this.normal.push(...n.toArray());
    this.uv.push(u, v);
    this.part.push(...part);
    return this.spot.length / 3 - 1;
  }
  card(
    mid: THREE.Vector3,
    side: THREE.Vector3,
    up: THREE.Vector3,
    out: THREE.Vector3,
    open: (p: THREE.Vector3) => number,
    sway: number,
    phase: number,
  ) {
    const [a, b, c, d] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([x, y]) => {
      const p = mid.clone().addScaledVector(side, x).addScaledVector(up, y),
        n = p
          .clone()
          .sub(new THREE.Vector3(0, 0.3, 0))
          .normalize()
          .lerp(out, 0.5)
          .normalize();
      return this.corner(p, n, (x + 1) / 2, (y + 1) / 2, [CARD, open(p), sway, phase]);
    });
    this.index.push(a, b, c, a, c, d);
  }
  done() {
    const g = new THREE.BufferGeometry();
    for (const [name, list, n] of [
      ["position", this.spot, 3],
      ["normal", this.normal, 3],
      ["uv", this.uv, 2],
      ["part", this.part, 4],
    ] as const)
      g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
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
const within = ([x, z, r, h]: number[], p: THREE.Vector3) =>
  Math.hypot((p.x - x) / r, (p.z - z) / r, (p.y - h * 0.46) / (h * 0.54));
const ROUND = [[0.0, 0.0, 0.42, 0.96]];
const bush = (set: number[][], cards: number, size: number, around: number, up: number, stems: number) => {
  const s = new Shape(),
    r = lots(around * 7 + cards),
    total = set.reduce((n, l) => n + l[2] * l[3], 0);
  const skin = ([x, z, wide, h]: number[], a: number, t: number, k: number) => {
    const lump = 1 + 0.1 * Math.sin(a * 3 + t * 5 + x * 40) + 0.07 * Math.sin(a * 5 - t * 9),
      e = t * 2.55 - 0.98;
    return new THREE.Vector3(
      x + Math.cos(a) * Math.cos(e) * wide * lump * k,
      Math.max(0, h * 0.46 + Math.sin(e) * h * 0.54 * k),
      z + Math.sin(a) * Math.cos(e) * wide * lump * k,
    );
  };
  const dim = (p: THREE.Vector3, own: number) => {
    const crease = set.reduce((d, l, k) => (k === own ? d : Math.min(d, within(l, p))), 9);
    return (
      THREE.MathUtils.clamp(0.26 + 0.78 * p.y + 0.3 * Math.hypot(p.x, p.z), 0.2, 1) *
      (0.55 + 0.45 * THREE.MathUtils.smoothstep(crease, 0.95, 1.4))
    );
  };
  const face = (p: THREE.Vector3, l: number[]) =>
    p
      .clone()
      .sub(new THREE.Vector3(l[0] * 0.75, l[3] * 0.3, l[1] * 0.75))
      .normalize();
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
        shoot = r() < 0.22 ? 1.35 : 1,
        flat = out
          .clone()
          .add(new THREE.Vector3(r() - 0.5, r() * 0.7, r() - 0.5).multiplyScalar(1.3))
          .normalize(),
        side = new THREE.Vector3(0, 1, 0).cross(flat).normalize(),
        lift = flat.clone().cross(side),
        big = size * (0.7 + 0.6 * r());
      if (shoot > 1) mid.addScaledVector(out, size * 0.45);
      s.card(
        mid,
        side.multiplyScalar(big),
        lift.multiplyScalar(big * shoot),
        out,
        (p) => dim(p, own),
        0.4 + 0.6 * t,
        r(),
      );
    }
  });
  for (let k = 0; k < stems; k += 1) {
    const a = k * 2.39996 + r(),
      lean = 0.12 + 0.36 * Math.sqrt((k + 0.5) / stems),
      tall = 0.72 + 0.32 * r() - lean * 0.3,
      foot = new THREE.Vector3(Math.cos(a) * 0.09, 0, Math.sin(a) * 0.09),
      knee = new THREE.Vector3(Math.cos(a) * lean * 0.45, tall * 0.5, Math.sin(a) * lean * 0.45),
      tip = new THREE.Vector3(Math.cos(a + 0.2) * lean, tall, Math.sin(a + 0.2) * lean);
    const paths = [
      [foot, knee, tip],
      ...(stems > 8
        ? [
            [
              knee,
              knee
                .clone()
                .lerp(tip, 0.6)
                .add(new THREE.Vector3(Math.cos(a + 1.6) * 0.09, 0.04, Math.sin(a + 1.6) * 0.09)),
              tip.clone().add(new THREE.Vector3(Math.cos(a + 1.5) * 0.15, -0.06 - 0.1 * r(), Math.sin(a + 1.5) * 0.15)),
            ],
          ]
        : []),
    ];
    for (const line of paths)
      for (const turn of stems > 8 ? [0, 1.571] : [0.8]) {
        const side = new THREE.Vector3(Math.cos(a + turn), 0, Math.sin(a + turn)),
          face = new THREE.Vector3(-side.z, 0.35, side.x).normalize(),
          o = s.spot.length / 3;
        line.forEach((p, j) => {
          for (const x of [-1, 1]) s.corner(p, face, x, j / 2, [STEM, 0.55 + 0.45 * p.y, 0.3 * p.y, 0]);
        });
        for (let j = 0; j < 2; j += 1)
          s.index.push(o + j * 2, o + j * 2 + 1, o + j * 2 + 2, o + j * 2 + 1, o + j * 2 + 3, o + j * 2 + 2);
      }
  }
  return s.done();
};
const grown = async () => {
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/trees/bush.glb"),
    piece = (name: string, kind: number) => {
      const g = plain(scene.getObjectByName(name) as THREE.Mesh),
        { position: p, normal: n, color: c } = g.attributes,
        many = p.count,
        part = new Float32Array(many * 4),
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
    r = lots(cards + 3),
    face = (o: THREE.Vector3, u: THREE.Vector3, w: THREE.Vector3, n: THREE.Vector3, nu: number, nw: number) => {
      const from = s.spot.length / 3;
      for (let j = 0; j <= nw; j += 1)
        for (let i = 0; i <= nu; i += 1) {
          const p = o
            .clone()
            .addScaledVector(u, i / nu)
            .addScaledVector(w, j / nw);
          s.corner(
            p,
            n
              .clone()
              .add(new THREE.Vector3(p.x * 0.3 * Math.abs(n.y), (p.y - 0.5) * 0.5, p.z * 0.6))
              .normalize(),
            0,
            0,
            [CORE, 0.3 + 0.7 * p.y, 0, Math.abs(n.y) > 0.5 ? 3 : Math.abs(n.x) > 0.5 ? 2 : 1],
          );
        }
      for (let j = 0; j < nw; j += 1)
        for (let i = 0; i < nu; i += 1) {
          const a = from + j * (nu + 1) + i;
          s.index.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1);
        }
    },
    V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  face(V(-0.5, 0, 0.5), V(1, 0, 0), V(0, 1, 0), V(0, 0, 1), cuts, 2);
  face(V(0.5, 0, -0.5), V(-1, 0, 0), V(0, 1, 0), V(0, 0, -1), cuts, 2);
  face(V(0.5, 0, 0.5), V(0, 0, -1), V(0, 1, 0), V(1, 0, 0), 1, 2);
  face(V(-0.5, 0, -0.5), V(0, 0, 1), V(0, 1, 0), V(-1, 0, 0), 1, 2);
  face(V(-0.5, 1, 0.5), V(1, 0, 0), V(0, 0, -1), V(0, 1, 0), cuts, 1);
  for (let k = 0; k < cards; k += 1) {
    const x = (k + 0.5 * r()) / cards - 0.48,
      which = k % 4,
      mid = which < 2 ? V(x, 0.96, (r() - 0.5) * 0.9) : V(x, 0.2 + 0.7 * r(), which === 2 ? 0.5 : -0.5),
      out = which < 2 ? V(0, 1, 0) : V(0, 0.2, which === 2 ? 1 : -1),
      a = r() * 6.283;
    s.card(
      mid,
      V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(size),
      V(0, 1, 0).multiplyScalar(size),
      out,
      () => 0.9,
      0.3,
      r(),
    );
  }
  return s.done();
};
const tuft = () => {
  const s = new Shape();
  for (let k = 0; k < 5; k += 1) {
    const a = k * 1.2566 + 0.3,
      side = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)),
      out = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)),
      o = s.spot.length / 3;
    for (const [h, lean] of [
      [0, 0],
      [0.55, 0.03],
      [1, 0.14],
    ])
      for (const x of [-1, 1])
        s.corner(
          side
            .clone()
            .multiplyScalar(x * 0.5)
            .addScaledVector(out, lean)
            .setY(h),
          new THREE.Vector3(side.x * x * 0.4 + out.x * 0.3, 0.85, side.z * x * 0.4 + out.z * 0.3).normalize(),
          (k % 2 ? -x : x) / 2 + 0.5,
          h,
          [BLADE, 0.32 + 0.75 * h, h * h, 0],
        );
    for (let j = 0; j < 2; j += 1)
      s.index.push(o + j * 2, o + j * 2 + 1, o + j * 2 + 3, o + j * 2, o + j * 2 + 3, o + j * 2 + 2);
  }
  return s.done();
};
const panel = () => {
  const s = new Shape(),
    r = lots(91),
    out = new THREE.Vector3(0, 0.25, 1).normalize(),
    tops = Array.from({ length: 9 }, (_, k) => (k % 2 ? 0.42 : 0.76) + 0.24 * r() - 0.03 * Math.abs(k - 4)),
    along = (k: number, h: number) =>
      ((k - 4) / 4) * (0.05 + 0.4 * Math.sqrt(h / tops[k]) * (1 - 0.45 * h * h)) + 0.03 * Math.sin(h * 11 + k * 1.7);
  for (let k = 0; k < 9; k += 1) {
    const top = tops[k],
      o = s.spot.length / 3;
    for (let j = 0; j <= 5; j += 1) {
      const h = (j / 5) * top,
        x = along(k, h);
      for (const e of [-1, 1]) s.corner(new THREE.Vector3(x, h, 0.12), out, e, j / 5, [STEM, 0.8, 0, 0]);
    }
    for (let j = 0; j < 5; j += 1)
      s.index.push(o + j * 2, o + j * 2 + 1, o + j * 2 + 2, o + j * 2 + 1, o + j * 2 + 3, o + j * 2 + 2);
  }
  for (let k = 0; k < 216; k += 1) {
    const own = k % 9,
      up1 = (Math.floor(k / 9) + 0.2 + 0.7 * r()) / 24,
      h = tops[own] * up1,
      leaf = 0.072 - 0.042 * up1,
      x = along(own, h) + (r() - 0.5) * (0.15 - 0.09 * up1),
      a = (r() - 0.5) * 2.4,
      tilt = (r() - 0.5) * 0.35,
      side = new THREE.Vector3(Math.cos(a), Math.sin(a) * 0.55, tilt),
      up = new THREE.Vector3(-Math.sin(a), Math.cos(a) * 0.55, 0.12);
    s.card(
      new THREE.Vector3(x, h, 0.15 + 0.7 * r()),
      side.multiplyScalar(leaf),
      up.multiplyScalar(leaf),
      out,
      () => 0.62 + 0.4 * r(),
      0.2,
      r(),
    );
  }
  return s.done();
};

const tile = (name: Tile) => TILES.indexOf(name).toFixed(1);
const table = (pick: Partial<Record<(typeof SHRUBS)[number], Tile>>, rest: Tile) =>
  SHRUBS.slice(0, 12)
    .map((k) => tile(pick[k] ?? rest))
    .join(", ");
const twig = (pick: Partial<Record<(typeof SHRUBS)[number], (typeof TWIGS)[number]>>) =>
  SHRUBS.slice(0, 12)
    .map((k) => (pick[k] ? TILES.length + TWIGS.indexOf(pick[k]) : -1).toFixed(1))
    .join(", ");
const vary =
  "varying float vKind; varying float vTone; varying float vWarm; varying float vFar; varying float vOpen; varying float vBare; varying float vPart; varying float vPot; varying vec2 vWall; flat varying vec3 vBay; varying vec2 vAt; flat varying float vTile;";
const head = `attribute vec4 tree; attribute vec4 kind; attribute vec4 part; ${vary}
const float LEAF[12] = float[12](${table({ dogwood: "elm", lilac: "petals", column: "cedar", cedar: "cedar", mound: "needle", plume: "plume", reed: "reed", bloom: "heads", cover: "feather", climber: "creeper" }, "broad")});
const float BARE[12] = float[12](${table({ plume: "plume", reed: "reed", bloom: "dry", column: "cedar", cedar: "cedar", mound: "needle", box: "broad" }, "twig")});
const float SPRIG[12] = float[12](${twig({ shrub: "linden", lilac: "bloom", dogwood: "elm" })});
${unlean}
const float BULK[12] = float[12](${table({ column: "cedarwall", cedar: "cedarwall", mound: "cedarwall" }, "leafwall")});`;
const body = `
vec3 set3 = unlean(kind.y); float code = floor(kind.z + 0.001), deep = (kind.z - code) * 8.0, when = floor(code / 16.0), k0 = code - when * 16.0, high = tree.w; int which = int(k0 + 0.5); bool pot = which == 14; if (pot) { which = 6; k0 = 6.0; } vPot = pot ? position.y : 2.0;
bool ever = which >= 3 && which <= 6, grass = which == 7 || which == 8; vKind = k0; vTone = hash2(tree.xy); vWarm = clamp((noise2(tree.xy * 0.115 + 31.0) - 0.5) * 1.9 + 0.5 + 0.10 * (hash2(tree.yx + 17.0) - 0.5), 0.0, 1.0); vOpen = part.y; vPart = part.x;
vFar = distance(vec3(tree.x, tree.y, tree.z + high * 0.5), uMe); float limit = min(${EDGE.toFixed(1)}, ${SEEN[0].toFixed(1)} + ${SEEN[1].toFixed(1)} * high), dream = dreamAt(tree.xy), t0 = risen(tree.xy, kind.w, 1.0, 1.4);
float have = (when < 0.5 ? 1.0 : when < 1.5 ? dream : 1.0 - dream) * t0 * (1.0 - smoothstep(limit * 0.84, limit, vFar)); if (which == 10) have *= 1.0 - smoothstep(0.2, 0.7, uSeason.x); if (doorway(tree.xyz, 0.8)) have = 0.0;
vBare = ever || grass ? 0.0 : step(part.w * 0.98 + 0.01, clamp(uSeason.w * 1.51 - vTone * 0.5, 0.0, 1.0)); if (part.x < 0.5) vBare = ever || grass ? 0.0 : step(0.5, uSeason.w);
bool spray = part.x > 1.1 && part.x < 1.5, leafy = which <= 2; bool gone = (part.x < 0.5 && (vBare > 0.5 || (NEARBY > 0.5 && leafy))) || (spray && vBare > 0.5 && part.w > 0.5) || (part.x > 1.5 && part.x < 2.5 && (ever || which == 10)) || (pot && part.x > 0.5 && position.y < 0.56);
float turn1 = fract(part.w * 7.77 + 0.31) * 0.98 + 0.01, come = smoothstep(FADE_IN.x, FADE_IN.y, vFar), leave = 1.0 - smoothstep(FADE_OUT.x, FADE_OUT.y, vFar); if (part.x > 0.5 && (turn1 > come || turn1 > leave)) gone = true;
float cs = cos(set3.x), sn = sin(set3.x); vec3 size3 = vec3(kind.x, high, deep), pp = position * size3; if (part.x < 0.5 && !(which == 5 || which == 6)) pp *= mix(0.55, 0.72, min(come, leave));
if (NEARBY < 0.5 && part.x > 1.5 && part.x < 2.5 && leafy) pp *= mix(0.72, 1.0, uSeason.w);
if (which == 3) pp.xz *= mix(1.25, 0.30, position.y); if (!(which == 5 || which == 6 || grass || which == 11)) pp += (vec3(noise2(tree.xy * 3.1 + position.xy * WARP.x), noise2(tree.yx * 2.3 + position.zx * WARP.x), noise2(tree.xy * 1.9 + position.yz * WARP.x)) - 0.5) * vec3(WARP.y * kind.x, 0.16 * high * position.y, WARP.y * kind.x) * smoothstep(0.0, 0.25, position.y);
if (part.x < 0.5 && (which == 5 || which == 6)) pp += normal * (noise2(tree.xy * 1.7 + pp.xz * 2.3 + pp.y * 1.9) - 0.5) * 0.16 * (pot ? 0.6 * step(0.6, position.y) : smoothstep(0.0, 0.2, position.y));
if (part.x > 1.5 && part.x < 2.5) pp += cross(normal, vec3(0.0, 1.0, 0.0)) * uv.x * (0.011 - 0.007 * uv.y) * (vFar < 26.0 ? 1.0 : 1.0 + 0.045 * (vFar - 26.0));
if (which == 11) { vWall = pp.xy; vBay = vec3(set3.y * 1.6 + 3.0, set3.z * 1.6 + 3.5, step(0.35, deep)); }
vTile = part.x < 0.5 ? BULK[which] : vBare > 0.5 ? BARE[which] : spray && leafy ? SPRIG[which] : LEAF[which];
vAt = part.x < 0.5 ? (part.w < 0.5 ? vec2(uv.x * 3.1 * kind.x, uv.y * high * 1.4) * 1.5 : part.w < 1.5 ? pp.xy : part.w < 2.5 ? pp.zy : pp.xz) * 1.15 : vec2(uv.x, 1.0 - uv.y);
pp = vec3(pp.x * cs - pp.z * sn, pp.y, pp.x * sn + pp.z * cs); if (which != 11) pp.y += (set3.y * pp.x - set3.z * pp.z) * (1.0 - 0.45 * position.y);
pp.xz += vec2(0.8, 0.5) * part.z * min(high, 1.6) * (grass ? 1.0 : 0.3) * (0.05 * sin(uT * 1.5 + tree.x * 0.5 + tree.y * 0.3) + 0.022 * sin(uT * 3.7 + tree.x * 2.1 + position.x * 5.0));
vNormal = normalize(normalMatrix * vec3(normal.x * cs - normal.z * sn, normal.y, normal.x * sn + normal.z * cs));
transformed = gone ? vec3(tree.x, tree.z - 400.0, -tree.y) : pp * have + vec3(tree.x, tree.z - 0.05 - 0.10 * kind.x * length(set3.yz), -tree.y);`;
const tail = `${vary} uniform highp sampler2DArray leaves; ${thinned}
${season}
vec4 leafAt() { vec2 at = vPart < 0.5 ? vAt : clamp(vAt, 0.003, 0.997); vec4 c = texture(leaves, vec3(at, vTile)); vec2 tx = vAt * 512.0, ddx = dFdx(tx), ddy = dFdy(tx); c.a *= 1.0 + 0.26 * max(0.0, 0.5 * log2(max(dot(ddx, ddx), dot(ddy, ddy)))); return vPart < 0.5 ? vec4(c.rgb, 1.0) : c; }
float clear1() {
  bool civic = vBay.z > 0.5; float first = civic ? 4.6 : 3.0, up = vWall.y - first, level = up < 0.0 ? 0.0 : 1.0 + floor(up / vBay.y), b = up < 0.0 ? vWall.y : up - (level - 1.0) * vBay.y, tall = up < 0.0 ? first : vBay.y;
  float a = (0.5 - abs(fract(vWall.x / vBay.x) - 0.5)) * vBay.x, beside = 0.5 * vBay.x - a; bool door = !civic && up < 0.0;
  vec2 d = vec2(beside - (civic ? 0.65 : 0.55), abs(b - 0.5 * (door ? tall - 0.5 : tall + (civic ? 0.1 : 0.45))) - 0.5 * (door ? tall - 0.5 : tall - (civic ? 1.5 : 1.45)));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - (door ? 0.5 : 0.1 + 0.3 * noise2(vWall * 2.1 + vTone * 40.0)) - 0.12 * noise2(vWall * 9.0);
}
vec3 stick() { vec3 red = mix(vec3(0.13, 0.075, 0.045), mix(vec3(0.42, 0.035, 0.03), vec3(0.56, 0.12, 0.04), vWarm), max(uSeason.w, 0.5 * uSeason.y)); return (vKind > 1.5 && vKind < 2.5 ? red : mix(vec3(0.15, 0.115, 0.09), vec3(0.24, 0.17, 0.12), vWarm)) * (0.75 + 0.5 * vTone); }
vec3 dye(vec3 c) {
  float l = dot(c, vec3(0.3, 0.6, 0.1)), fresh = uSeason.z, late = clamp(uSeason.y * 1.5 - vTone * 0.4, 0.0, 1.0); int k = int(vKind + 0.5);
  if (k == 7 || k == 8) {
    float straw = smoothstep(-0.01, 0.05, c.r - c.g); vec3 blade = l * mix(k == 7 ? vec3(0.86, 1.10, 0.62) : vec3(0.78, 1.16, 0.55), vec3(1.05, 1.12, 0.74), vWarm);
    blade = mix(blade, l * vec3(1.0, 1.5, 0.5), fresh * 0.6); float dry = clamp(max(uSeason.y * 0.95 - vTone * 0.2, uSeason.w), 0.0, 1.0); blade = mix(blade, l * mix(vec3(1.75, 1.30, 0.70), vec3(1.75, 1.05, 0.52), vWarm), dry);
    return mix(blade * 1.15, mix(vec3(l), c, 0.62) * mix(vec3(0.96), vec3(0.98, 0.84, 0.86), vWarm), straw);
  }
  if (k == 9) {
    if (vBare > 0.5) return c * mix(vec3(0.86, 0.66, 0.46), vec3(0.70, 0.52, 0.38), vWarm);
    float grey = smoothstep(0.34, 0.82, c.b / max(c.g, 0.01)); vec3 petal = vWarm < 0.34 ? vec3(0.98, 0.96, 0.88) : vWarm < 0.58 ? vec3(0.96, 0.56, 0.66) : vWarm < 0.80 ? vec3(0.50, 0.52, 0.92) : vec3(1.0, 0.74, 0.16);
    vec3 leaf = min(l, 0.16) * mix(vec3(0.74, 1.24, 0.50), vec3(1.6, 1.0, 0.42), late); petal = mix(petal, vec3(0.62, 0.86, 0.36), fresh); petal = mix(petal, vec3(0.78, 0.56, 0.38), max(late * 0.85, uSeason.w)); return mix(leaf, min(l, 0.62) * petal, grey);
  }
  float petals = k == 1 ? smoothstep(0.24, 0.5, c.b) : 0.0;
  vec3 tint = k == 3 || k == 5 ? vec3(0.84, 1.16, 0.58) : k == 4 ? mix(vec3(0.72, 1.12, 0.62), vec3(0.72, 1.05, 0.98), step(0.55, vWarm)) : k == 6 ? vec3(0.82, 1.20, 0.50) : k == 2 ? vec3(0.86, 1.34, 0.66) : k == 0 ? (vWarm > 0.80 ? vec3(1.20, 0.58, 0.60) : mix(vec3(0.74, 1.26, 0.54), vec3(1.16, 1.46, 0.44), vWarm)) : vec3(0.80, 1.30, 0.58);
  vec3 leaf = l * tint * mix(0.84, 1.16, vTone); bool ever = k >= 3 && k <= 6; if (k == 1) leaf = mix(leaf, vec3(0.13, 0.20, 0.06), petals);
  leaf = mix(leaf, l * (ever ? vec3(0.95, 1.40, 0.55) : vec3(1.25, 1.62, 0.44)), fresh * (ever ? 0.35 : 0.6));
  if (k == 1) leaf = mix(leaf, (vWarm < 0.6 ? vec3(0.62, 0.42, 0.80) : vec3(0.92, 0.88, 0.90)) * (0.4 + 2.2 * l), fresh * max(petals, 0.55) * step(0.5, vPart));
  if (k == 6) leaf = mix(leaf, l * vec3(1.02, 0.96, 0.46), 0.7 * uGarden.y);
  if (!ever) leaf = mix(leaf, l * (k == 0 ? (vWarm < 0.4 ? vec3(2.0, 0.38, 0.24) : vec3(2.0, 0.98, 0.30)) : k == 2 ? vec3(1.45, 0.46, 0.44) : k == 11 ? mix(mix(vec3(0.80, 0.15, 0.15), vec3(1.20, 0.27, 0.18), smoothstep(0.25, 0.6, noise2(vWall * 2.6 + vTone * 30.0))), vec3(0.92, 0.88, 0.36), smoothstep(0.62, 0.9, noise2(vWall * 1.7 + 9.0 + vTone * 30.0))) : k == 1 ? vec3(1.35, 1.25, 0.42) : vec3(1.7, 1.2, 0.4)), late);
  return leaf;
}`;
const paint = `vec4 leaf4 = leafAt(); if ((vKind > 6.5 && vKind < 7.5 && uSeason.z > 0.6 && leaf4.r > leaf4.g + 0.01) || (vPart < 0.5 && kept() < 0.02) || (vKind > 10.5 && vKind < 11.5 && clear1() < 0.0)) discard;
if (vPart > 1.5 && vPart < 2.5) { diffuseColor = vec4(stick() * (0.4 + 0.6 * vOpen), 1.0); }
else if (vPot < 0.46) { float board = vPot * 7.0, seam = smoothstep(0.0, 0.10, fract(board)) * smoothstep(1.0, 0.94, fract(board)); diffuseColor = vec4(mix(vec3(0.36, 0.21, 0.105), vec3(0.45, 0.29, 0.16), hash2(vec2(floor(board), vTone * 40.0))) * (0.84 + 0.3 * noise2(vec2(vAt.x * 5.0, vPot * 90.0))) * mix(0.38, 1.0, seam), 1.0); }
else { diffuseColor.a = leaf4.a; diffuseColor.rgb = (vBare > 0.5 && vPart > 0.5 && vTile == ${tile("twig")} ? stick() * 1.1 : dye(leaf4.rgb) * (vPart < 0.5 ? vec3(0.95) : vPart > 1.1 && vKind > 1.5 && vKind < 2.5 ? vec3(0.72, 0.80, 0.60) : vec3(1.0))) * (vPart > 1.1 ? mix(0.12, 1.04, smoothstep(0.08, 0.80, vOpen)) : 0.22 + 0.78 * vOpen); }`;
const material = (
  leaves: { value: THREE.Texture },
  variant: Variant<"shrub">,
  from: number[] | null,
  to: number[] | null,
) => {
  const m = patch(
    new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: 0.4, alphaToCoverage: true }),
    identified(family("shrub", "all")),
    head,
    body,
    `${tail}\n${parted}`,
    {
      map_fragment: `${parting} ${paint}`,
      normal_fragment_begin:
        "normal = normalize(vNormal); nonPerturbedNormal = normal; dust(diffuseColor.rgb, normal, vPart > 1.5 && vPart < 2.5 || vPot < 0.46 ? 0.12 : vPart > 2.5 ? 0.42 * smoothstep(0.55, 1.0, vOpen) : vBare > 0.5 ? 0.2 : 0.95, vOpen, vAt * 5.0 + vTone * 40.0);",
      lights_fragment_begin: shine("1.0", "vBare > 0.5 || vPart < 0.5 ? 0.0 : 1.0"),
    },
    { ...world, leaves },
  );
  named(family("shrub", variant), m);
  m.defines = {
    ...m.defines,
    NEARBY: from ? "0.0" : "1.0",
    WARP: from ? "vec2(2.7, 0.36)" : "vec2(1.3, 0.22)",
    FADE_IN: from ? `vec2(${from[0].toFixed(1)}, ${from[1].toFixed(1)})` : "vec2(-2.0, -1.0)",
    FADE_OUT: to ? `vec2(${to[1].toFixed(1)}, ${to[2].toFixed(1)})` : "vec2(1e6, 2e6)",
  };
  return m;
};
interface Beds {
  near: Bed;
  far: Bed;
  wall: Bed;
  wallFar: Bed;
  speck: Bed;
  blades: Bed;
  vines: Bed;
  shade: Bed;
  wallShade: Bed;
}
const build = async (scene: THREE.Scene): Promise<Beds> => {
  const leaves = { value: (await tiles()) as THREE.Texture },
    near = material(leaves, "near", null, SWAP),
    far = material(leaves, "far", SWAP, null),
    middle = material(leaves, "middle", SWAP, AFAR),
    speck = material(leaves, "speck", AFAR, null),
    all = material(leaves, "all", null, null),
    simple = bush(LOBES.slice(0, 3), 24, 0.17, 5, 2, 5),
    { near: twigs, middle: clumps } = await grown(),
    block = hedge(9, 0.17, 1);
  const dark = patch(
    new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: 0.4, side: THREE.DoubleSide }),
    identified(family("shrub", "shade")),
    head,
    body.replace(
      "vNormal = normalize(normalMatrix * vec3(normal.x * cs - normal.z * sn, normal.y, normal.x * sn + normal.z * cs));",
      "",
    ),
    tail,
    { map_fragment: "diffuseColor.a = vPart > 1.5 && vPart < 2.5 ? 1.0 : leafAt().a;" },
    { ...world, leaves },
  );
  dark.defines = { NEARBY: "0.0", WARP: "vec2(2.7, 0.36)", FADE_IN: "vec2(-2.0, -1.0)", FADE_OUT: "vec2(1e6, 2e6)" };
  const hidden = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
    seen = (room: number, g: THREE.BufferGeometry, m: THREE.Material) =>
      new Bed(scene, room, [[g, m, null]], "seen", true),
    cast = (room: number, g: THREE.BufferGeometry) => new Bed(scene, room, [[g, hidden, dark]], "shadow", false);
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

let beds: Beds | null = null,
  last: { x: number; y: number; z: number; sx: number; sy: number; plots: Plot[] } = {
    x: 1e9,
    y: 1e9,
    z: 0,
    sx: 1e9,
    sy: 1e9,
    plots: [],
  };
export const bushes = (scene: THREE.Scene) =>
  build(scene)
    .then((b) => {
      beds = b;
    })
    .catch((e) => {
      console.error("no shrubs", e);
    });
export const tend = (plots: Iterable<Plot | null>, shadow: { x: number; y: number; r: number }) => {
  if (!beds) return;
  const eye = uni.uMe.value,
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
  const all = Object.values(beds) as Bed[],
    { near, far, wall, wallFar, speck, blades, vines, shade, wallShade } = beds,
    CEDAR = at("cedar"),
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
        high = r[s + 3],
        d = Math.hypot(r[s] - eye.x, r[s + 1] - eye.y, r[s + 2] + high * 0.5 - eye.z);
      if (d > Math.min(EDGE, SEEN[0] + SEEN[1] * high) + STEP) continue;
      const kind = Math.floor(r[s + 6]) % 16,
        straight = kind === CEDAR || kind === BOX || kind === PLANTER,
        put = (b: Bed) => {
          if (b.count < b.data.length / ROW) {
            b.data.set(r.subarray(s, s + ROW), b.count * ROW);
            b.count += 1;
          }
        };
      if (kind === PLUME || kind === REED) put(blades);
      else if (kind === CLIMBER) put(vines);
      else {
        if (d < SWAP[2] + STEP) put(straight ? wall : near);
        if (d > SWAP[0] - STEP && (straight || d < AFAR[2] + STEP)) put(straight ? wallFar : far);
        if (!straight && d > AFAR[0] - STEP) put(speck);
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
