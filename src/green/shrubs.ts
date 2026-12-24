import * as THREE from "three";
import { HALF, patch, uni } from "../core";
import { Bed, hash, ROW, season, shine, thinned, world } from "./common";
import { KINDS } from "./kinds";
import { type Sod, groundAt } from "./low";
import { TILES, type Tile, tiles } from "./tiles";

export const SHRUBS = ["shrub", "lilac", "dogwood", "column", "mound", "cedar", "box", "plume", "reed", "bloom", "cover", "climber", "sapling", "willow"] as const;
const at = (name: (typeof SHRUBS)[number]) => SHRUBS.indexOf(name), BYTES = 9, DREAM = 1;
const SWAP = [22, 24, 26], EDGE = 235, CAST = 48, STEP = 1.2, YOUNG = ["birch", "maple", "bloom", "linden", "spruce", "bloom"] as const;
export interface Plot { rows: Float32Array; count: number; x: number; y: number }

export const parse = (code: string, born: number, x0: number, y0: number, sod: Sod): { plot: Plot; trees: number[]; sort: number[] } => {
  const bytes = Uint8Array.from(atob(code), (c) => c.charCodeAt(0)), many = Math.floor(bytes.length / BYTES), view = new DataView(bytes.buffer), rows = new Float32Array(many * ROW), trees: number[] = [], sort: number[] = [];
  let used = 0;
  for (let k = 0; k < many; k += 1) {
    const o = k * BYTES, u = view.getUint16(o, true) / 512, v = view.getUint16(o + 2, true) / 512, high = bytes[o + 4] / 28, wide = bytes[o + 5] / 24, deep = bytes[o + 6] / 24, turn = bytes[o + 7] / 256 * Math.PI * 2, kind = bytes[o + 8] & 31, when = bytes[o + 8] >> 5, x = x0 + u, y = y0 + v, ground = groundAt(sod, u, v);
    if (kind >= at("sapling")) { trees.push(x, y, ground, high, wide, when === DREAM ? 1 : 0); sort.push(KINDS.indexOf(kind === at("willow") ? "willow" : YOUNG[Math.floor(hash(x * 1.9, y * 2.7) * YOUNG.length)]) + 1); continue; }
    rows.set([x, y, ground, high, wide, -turn, kind + when * 16 + Math.min(0.99, deep / 8), born], used * ROW);
    used += 1;
  }
  return { plot: { rows: rows.slice(0, used * ROW), count: used, x: x0 + HALF, y: y0 + HALF }, trees, sort };
};

const lots = (s: number) => () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
const CORE = 0, CARD = 1, STEM = 2, BLADE = 3;
class Shape {
  spot: number[] = []; normal: number[] = []; uv: number[] = []; part: number[] = []; index: number[] = [];
  corner(p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, part: [kind: number, open: number, sway: number, phase: number]) { this.spot.push(...p.toArray()); this.normal.push(...n.toArray()); this.uv.push(u, v); this.part.push(...part); return this.spot.length / 3 - 1; }
  card(mid: THREE.Vector3, side: THREE.Vector3, up: THREE.Vector3, out: THREE.Vector3, open: (p: THREE.Vector3) => number, sway: number, phase: number) {
    const [a, b, c, d] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { const p = mid.clone().addScaledVector(side, x).addScaledVector(up, y), n = p.clone().sub(new THREE.Vector3(0, 0.3, 0)).normalize().lerp(out, 0.5).normalize(); return this.corner(p, n, (x + 1) / 2, (y + 1) / 2, [CARD, open(p), sway, phase]); });
    this.index.push(a, b, c, a, c, d);
  }
  done() {
    const g = new THREE.BufferGeometry();
    for (const [name, list, n] of [["position", this.spot, 3], ["normal", this.normal, 3], ["uv", this.uv, 2], ["part", this.part, 4]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
    return g.setIndex(this.index);
  }
}
const shade = (p: THREE.Vector3) => THREE.MathUtils.clamp(0.24 + 0.82 * p.y + 0.35 * (Math.hypot(p.x, p.z) - 0.3), 0.2, 1);
const dome = (cards: number, size: number, around: number, up: number, stems: number) => {
  const s = new Shape(), r = lots(around * 7 + cards), v = new THREE.Vector3(), n = new THREE.Vector3();
  const skin = (a: number, h: number, k: number) => { const lump = 1 + 0.09 * Math.sin(a * 3 + h * 5) + 0.06 * Math.sin(a * 5 - h * 9), t = Math.sin(Math.min(1, h * 0.9 + 0.14) * Math.PI * 0.94); return v.set(Math.cos(a) * 0.5 * t * lump * k, h * k + (1 - k) * 0.28, Math.sin(a) * 0.5 * t * lump * k).clone(); };
  for (let j = 0; j <= up; j += 1) for (let i = 0; i <= around; i += 1) { const a = i / around * Math.PI * 2, h = j / up * 0.97, p = skin(a, h, 0.8); n.copy(p).sub(new THREE.Vector3(0, 0.32, 0)).normalize(); s.corner(p, n, i / around, j / up, [CORE, shade(p) * 0.7, 0, 0]); }
  for (let j = 0; j < up; j += 1) for (let i = 0; i < around; i += 1) { const o = j * (around + 1) + i; s.index.push(o, o + around + 1, o + 1, o + 1, o + around + 1, o + around + 2); }
  for (let k = 0; k < cards; k += 1) {
    const h = 0.1 + 0.88 * Math.pow((k + 0.5) / cards, 0.85), a = k * 2.39996, mid = skin(a, h, 0.86), out = mid.clone().sub(new THREE.Vector3(0, 0.3, 0)).normalize(), flat = out.clone().add(new THREE.Vector3(r() - 0.5, r() * 0.6, r() - 0.5).multiplyScalar(1.1)).normalize(), side = new THREE.Vector3(0, 1, 0).cross(flat).normalize(), lift = flat.clone().cross(side), big = size * (0.8 + 0.4 * r());
    s.card(mid, side.multiplyScalar(big), lift.multiplyScalar(big), out, shade, 0.5 + 0.5 * h, r());
  }
  for (let k = 0; k < stems; k += 1) {
    const a = k * 2.39996 + r(), lean = 0.12 + 0.36 * Math.sqrt((k + 0.5) / stems), tall = 0.72 + 0.32 * r() - lean * 0.3, foot = new THREE.Vector3(Math.cos(a) * 0.09, 0, Math.sin(a) * 0.09), knee = new THREE.Vector3(Math.cos(a) * lean * 0.45, tall * 0.5, Math.sin(a) * lean * 0.45), tip = new THREE.Vector3(Math.cos(a + 0.2) * lean, tall, Math.sin(a + 0.2) * lean);
    const paths = [[foot, knee, tip], ...(stems > 8 ? [[knee, knee.clone().lerp(tip, 0.6).add(new THREE.Vector3(Math.cos(a + 1.6) * 0.09, 0.04, Math.sin(a + 1.6) * 0.09)), tip.clone().add(new THREE.Vector3(Math.cos(a + 1.5) * 0.15, -0.06 - 0.1 * r(), Math.sin(a + 1.5) * 0.15))]] : [])];
    for (const line of paths) for (const turn of [0, 1.571]) {
      const side = new THREE.Vector3(Math.cos(a + turn), 0, Math.sin(a + turn)), face = new THREE.Vector3(-side.z, 0.35, side.x).normalize(), o = s.spot.length / 3;
      line.forEach((p, j) => { for (const x of [-1, 1]) s.corner(p, face, x, j / 2, [STEM, 0.55 + 0.45 * p.y, 0.3 * p.y, 0]); });
      for (let j = 0; j < 2; j += 1) s.index.push(o + j * 2, o + j * 2 + 1, o + j * 2 + 2, o + j * 2 + 1, o + j * 2 + 3, o + j * 2 + 2);
    }
  }
  return s.done();
};
const hedge = (cards: number, size: number, cuts: number) => {
  const s = new Shape(), r = lots(cards + 3), face = (o: THREE.Vector3, u: THREE.Vector3, w: THREE.Vector3, n: THREE.Vector3, nu: number, nw: number) => {
    const from = s.spot.length / 3;
    for (let j = 0; j <= nw; j += 1) for (let i = 0; i <= nu; i += 1) { const p = o.clone().addScaledVector(u, i / nu).addScaledVector(w, j / nw); s.corner(p, n.clone().add(new THREE.Vector3(p.x * 0.3 * Math.abs(n.y), (p.y - 0.5) * 0.5, p.z * 0.6)).normalize(), 0, 0, [CORE, 0.3 + 0.7 * p.y, 0, Math.abs(n.y) > 0.5 ? 3 : Math.abs(n.x) > 0.5 ? 2 : 1]); }
    for (let j = 0; j < nw; j += 1) for (let i = 0; i < nu; i += 1) { const a = from + j * (nu + 1) + i; s.index.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); }
  }, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  face(V(-0.5, 0, 0.5), V(1, 0, 0), V(0, 1, 0), V(0, 0, 1), cuts, 2); face(V(0.5, 0, -0.5), V(-1, 0, 0), V(0, 1, 0), V(0, 0, -1), cuts, 2);
  face(V(0.5, 0, 0.5), V(0, 0, -1), V(0, 1, 0), V(1, 0, 0), 1, 2); face(V(-0.5, 0, -0.5), V(0, 0, 1), V(0, 1, 0), V(-1, 0, 0), 1, 2); face(V(-0.5, 1, 0.5), V(1, 0, 0), V(0, 0, -1), V(0, 1, 0), cuts, 1);
  for (let k = 0; k < cards; k += 1) {
    const x = (k + 0.5 * r()) / cards - 0.48, which = k % 4, mid = which < 2 ? V(x, 0.96, (r() - 0.5) * 0.9) : V(x, 0.2 + 0.7 * r(), which === 2 ? 0.5 : -0.5), out = which < 2 ? V(0, 1, 0) : V(0, 0.2, which === 2 ? 1 : -1), a = r() * 6.283;
    s.card(mid, V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(size), V(0, 1, 0).multiplyScalar(size), out, () => 0.9, 0.3, r());
  }
  return s.done();
};
const tuft = () => {
  const s = new Shape();
  for (let k = 0; k < 5; k += 1) {
    const a = k * 1.2566 + 0.3, side = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), out = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), o = s.spot.length / 3;
    for (const [h, lean] of [[0, 0], [0.55, 0.03], [1, 0.14]]) for (const x of [-1, 1]) s.corner(side.clone().multiplyScalar(x * 0.5).addScaledVector(out, lean).setY(h), new THREE.Vector3(side.x * x * 0.4 + out.x * 0.3, 0.85, side.z * x * 0.4 + out.z * 0.3).normalize(), (k % 2 ? -x : x) / 2 + 0.5, h, [BLADE, 0.32 + 0.75 * h, h * h, 0]);
    for (let j = 0; j < 2; j += 1) s.index.push(o + j * 2, o + j * 2 + 1, o + j * 2 + 3, o + j * 2, o + j * 2 + 3, o + j * 2 + 2);
  }
  return s.done();
};
const panel = () => {
  const s = new Shape(), r = lots(91);
  for (let k = 0; k < 46; k += 1) {
    const h = Math.pow((k + 0.5) / 46, 1.15), x = ((k * 0.618) % 1 - 0.5) * (1 - 0.55 * h * h) * 0.9, a = (r() - 0.5) * 2.4, tilt = (r() - 0.5) * 0.35, side = new THREE.Vector3(Math.cos(a), Math.sin(a) * 0.55, tilt), up = new THREE.Vector3(-Math.sin(a), Math.cos(a) * 0.55, 0.12);
    s.card(new THREE.Vector3(x, 0.06 + h * 0.88, 0.15 + 0.7 * r()), side.multiplyScalar(0.13), up.multiplyScalar(0.13), new THREE.Vector3(0, 0.25, 1).normalize(), () => 0.62 + 0.4 * r(), 0.2, r());
  }
  return s.done();
};

const tile = (name: Tile) => TILES.indexOf(name).toFixed(1);
const table = (pick: Partial<Record<(typeof SHRUBS)[number], Tile>>, rest: Tile) => SHRUBS.slice(0, 12).map((k) => tile(pick[k] ?? rest)).join(", ");
const vary = "varying float vKind; varying float vTone; varying float vWarm; varying float vFar; varying float vOpen; varying float vBare; varying float vPart; varying vec2 vAt; flat varying float vTile;";
const head = `attribute vec4 tree; attribute vec4 kind; attribute vec4 part; ${vary}
const float LEAF[12] = float[12](${table({ dogwood: "elm", lilac: "petals", column: "cedar", cedar: "cedar", mound: "needle", plume: "plume", reed: "reed", bloom: "heads", cover: "feather", climber: "creeper" }, "broad")});
const float BARE[12] = float[12](${table({ plume: "plume", reed: "reed", bloom: "dry", column: "cedar", cedar: "cedar", mound: "needle", box: "broad" }, "twig")});
const float BULK[12] = float[12](${table({ column: "cedarwall", cedar: "cedarwall", mound: "cedarwall" }, "leafwall")});`;
const body = `
float code = floor(kind.z + 0.001), deep = (kind.z - code) * 8.0, when = floor(code / 16.0), k0 = code - when * 16.0, high = tree.w; int which = int(k0 + 0.5);
bool ever = which >= 3 && which <= 6, grass = which == 7 || which == 8; vKind = k0; vTone = hash2(tree.xy); vWarm = hash2(tree.yx + 17.0); vOpen = part.y; vPart = part.x;
vFar = distance(vec3(tree.x, tree.y, tree.z + high * 0.5), uMe); float limit = min(${EDGE.toFixed(1)}, 95.0 + 80.0 * high), dream = dreamAt(tree.xy), t0 = clamp((uT - kind.w - distance(tree.xy, uMe.xy) * 0.0025 - 0.5) / 1.4, 0.0, 1.0);
float have = (when < 0.5 ? 1.0 : when < 1.5 ? dream : 1.0 - dream) * (1.0 - pow(1.0 - t0, 3.0)) * (1.0 - smoothstep(limit * 0.84, limit, vFar)); if (which == 10) have *= 1.0 - smoothstep(0.2, 0.7, uSeason.x); if (doorway(tree.xyz, 0.8)) have = 0.0;
vBare = ever || grass ? 0.0 : step(part.w * 0.98 + 0.01, clamp(uSeason.w * 1.51 - vTone * 0.5, 0.0, 1.0)); if (part.x < 0.5) vBare = ever || grass ? 0.0 : step(0.5, uSeason.w);
bool gone = (part.x < 0.5 && vBare > 0.5) || (part.x > 1.5 && part.x < 2.5 && (ever || which == 10));
float cs = cos(kind.y), sn = sin(kind.y); vec3 size3 = vec3(kind.x, high, deep), pp = position * size3;
if (part.x < 0.5 && (which == 5 || which == 6)) pp += normal * (noise2(tree.xy * 1.7 + pp.xz * 2.3 + pp.y * 1.9) - 0.5) * 0.16 * smoothstep(0.0, 0.2, position.y);
if (part.x > 1.5 && part.x < 2.5) pp += cross(normal, vec3(0.0, 1.0, 0.0)) * uv.x * (0.011 - 0.007 * uv.y) * (vFar < 26.0 ? 1.0 : 1.0 + 0.045 * (vFar - 26.0));
vTile = part.x < 0.5 ? BULK[which] : vBare > 0.5 ? BARE[which] : LEAF[which];
vAt = part.x < 0.5 ? (part.w < 0.5 ? vec2(uv.x * 3.1 * kind.x, uv.y * high * 1.2) : part.w < 1.5 ? pp.xy : part.w < 2.5 ? pp.zy : pp.xz) * 1.15 : vec2(uv.x, 1.0 - uv.y);
pp = vec3(pp.x * cs - pp.z * sn, pp.y, pp.x * sn + pp.z * cs);
pp.xz += vec2(0.8, 0.5) * part.z * min(high, 1.6) * (grass ? 1.0 : 0.3) * (0.05 * sin(uT * 1.5 + tree.x * 0.5 + tree.y * 0.3) + 0.022 * sin(uT * 3.7 + tree.x * 2.1 + position.x * 5.0));
vNormal = normalize(normalMatrix * vec3(normal.x * cs - normal.z * sn, normal.y, normal.x * sn + normal.z * cs));
transformed = gone ? vec3(tree.x, tree.z - 400.0, -tree.y) : pp * have + vec3(tree.x, tree.z - 0.04, -tree.y);`;
const tail = `${vary} uniform highp sampler2DArray leaves; ${thinned}
${season}
vec4 leafAt() { vec2 at = vPart < 0.5 ? vAt : clamp(vAt, 0.003, 0.997); vec4 c = texture(leaves, vec3(at, vTile)); vec2 tx = vAt * 512.0, ddx = dFdx(tx), ddy = dFdy(tx); c.a *= 1.0 + 0.26 * max(0.0, 0.5 * log2(max(dot(ddx, ddx), dot(ddy, ddy)))); return vPart < 0.5 ? vec4(c.rgb, 1.0) : c; }
vec3 stick() { vec3 red = mix(vec3(0.42, 0.035, 0.03), vec3(0.56, 0.12, 0.04), vWarm); return (vKind > 1.5 && vKind < 2.5 ? red : mix(vec3(0.15, 0.115, 0.09), vec3(0.24, 0.17, 0.12), vWarm)) * (0.75 + 0.5 * vTone); }
vec3 dye(vec3 c) {
  float l = dot(c, vec3(0.3, 0.6, 0.1)), fresh = uSeason.z, late = clamp(uSeason.y * 1.5 - vTone * 0.4, 0.0, 1.0); int k = int(vKind + 0.5);
  if (k == 7 || k == 8) {
    float straw = smoothstep(-0.01, 0.05, c.r - c.g); vec3 blade = l * mix(k == 7 ? vec3(0.86, 1.10, 0.62) : vec3(0.78, 1.16, 0.55), vec3(1.05, 1.12, 0.74), vWarm);
    blade = mix(blade, l * vec3(1.0, 1.5, 0.5), fresh * 0.6); float dry = clamp(max(uSeason.y * 0.95 - vTone * 0.2, uSeason.w), 0.0, 1.0); blade = mix(blade, l * mix(vec3(1.75, 1.30, 0.70), vec3(1.75, 1.05, 0.52), vWarm), dry);
    return mix(blade * 1.15, mix(vec3(l), c, 0.62) * mix(vec3(0.96), vec3(0.98, 0.84, 0.86), vWarm), straw);
  }
  if (k == 9) {
    if (vBare > 0.5) return c * mix(vec3(0.86, 0.66, 0.46), vec3(0.70, 0.52, 0.38), vWarm);
    float grey = smoothstep(0.16, 0.05, (max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b))) / max(l, 0.02)) * smoothstep(0.10, 0.24, l); vec3 petal = vWarm < 0.34 ? vec3(0.98, 0.96, 0.88) : vWarm < 0.58 ? vec3(0.96, 0.56, 0.66) : vWarm < 0.80 ? vec3(0.50, 0.52, 0.92) : vec3(1.0, 0.74, 0.16);
    vec3 leaf = l * mix(vec3(0.80, 1.22, 0.46), vec3(1.6, 1.0, 0.42), late); petal = mix(petal, vec3(0.62, 0.86, 0.36), fresh); petal = mix(petal, vec3(0.78, 0.56, 0.38), max(late * 0.85, uSeason.w)); return mix(leaf, l * 1.25 * petal, grey);
  }
  float petals = k == 1 ? smoothstep(0.24, 0.5, c.b) : 0.0;
  vec3 tint = k == 3 || k == 5 ? vec3(0.84, 1.16, 0.58) : k == 4 ? mix(vec3(0.72, 1.12, 0.62), vec3(0.72, 1.05, 0.98), step(0.55, vWarm)) : k == 6 ? vec3(0.82, 1.20, 0.50) : k == 2 ? vec3(0.86, 1.34, 0.66) : k == 0 ? (vWarm > 0.80 ? vec3(1.20, 0.58, 0.60) : mix(vec3(0.74, 1.26, 0.54), vec3(1.16, 1.46, 0.44), vWarm)) : vec3(0.80, 1.30, 0.58);
  vec3 leaf = l * tint * mix(0.84, 1.16, vTone); bool ever = k >= 3 && k <= 6; if (k == 1) leaf = mix(leaf, vec3(0.13, 0.20, 0.06), petals);
  leaf = mix(leaf, l * (ever ? vec3(0.95, 1.40, 0.55) : vec3(1.25, 1.62, 0.44)), fresh * (ever ? 0.35 : 0.6));
  if (k == 1) leaf = mix(leaf, (vWarm < 0.6 ? vec3(0.62, 0.42, 0.80) : vec3(0.92, 0.88, 0.90)) * (0.4 + 2.2 * l), fresh * max(petals, 0.55));
  if (!ever) leaf = mix(leaf, l * (k == 0 ? (vWarm < 0.4 ? vec3(2.0, 0.38, 0.24) : vec3(2.0, 0.98, 0.30)) : k == 2 ? vec3(1.45, 0.46, 0.44) : k == 11 ? vec3(1.75, 0.30, 0.20) : k == 1 ? vec3(1.35, 1.25, 0.42) : vec3(1.7, 1.2, 0.4)), late);
  return leaf;
}`;
const paint = `vec4 leaf4 = leafAt(); if (kept() < 0.5) discard;
if (vPart > 1.5 && vPart < 2.5) { diffuseColor = vec4(stick(), 1.0); }
else { diffuseColor.a = leaf4.a; diffuseColor.rgb = (vBare > 0.5 && vPart > 0.5 && vTile == ${tile("twig")} ? stick() * 1.1 : dye(leaf4.rgb) * (vPart < 0.5 ? 0.85 : 1.0)) * (0.22 + 0.78 * vOpen); }`;
const material = (leaves: { value: THREE.Texture }, key: string, from: number[] | null, to: number[] | null) => {
  const m = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: 0.4, alphaToCoverage: true }), "shrub", head, body, tail, {
    map_fragment: paint,
    normal_fragment_begin: "normal = normalize(vNormal); nonPerturbedNormal = normal; dust(diffuseColor.rgb, normal, vPart > 1.5 && vPart < 2.5 ? 0.12 : vPart > 2.5 ? 0.42 * smoothstep(0.55, 1.0, vOpen) : vBare > 0.5 ? 0.2 : 0.95, vOpen, vAt * 5.0 + vTone * 40.0);",
    lights_fragment_begin: shine("1.0", "vBare > 0.5 || vPart < 0.5 ? 0.0 : 1.0"),
  }, { ...world, leaves });
  m.name = key;
  m.defines = { ...m.defines, FADE_IN: from ? `vec2(${from[0].toFixed(1)}, ${from[1].toFixed(1)})` : "vec2(-2.0, -1.0)", FADE_OUT: to ? `vec2(${to[1].toFixed(1)}, ${to[2].toFixed(1)})` : "vec2(1e6, 2e6)" };
  return m;
};
interface Beds { near: Bed; far: Bed; wall: Bed; wallFar: Bed; blades: Bed; vines: Bed; shade: Bed; wallShade: Bed }
const build = async (scene: THREE.Scene): Promise<Beds> => {
  const leaves = { value: await tiles() as THREE.Texture }, near = material(leaves, "shrub near", null, SWAP), far = material(leaves, "shrub far", SWAP, null), all = material(leaves, "shrub", null, null), simple = dome(11, 0.3, 7, 3, 7), block = hedge(9, 0.17, 1);
  const dark = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: 0.4, side: THREE.DoubleSide }), "shrub-shade", head, body.replace("vNormal = normalize(normalMatrix * vec3(normal.x * cs - normal.z * sn, normal.y, normal.x * sn + normal.z * cs));", ""), tail, { map_fragment: "diffuseColor.a = vPart > 1.5 && vPart < 2.5 ? 1.0 : leafAt().a;" }, { ...world, leaves });
  dark.defines = { FADE_IN: "vec2(-2.0, -1.0)", FADE_OUT: "vec2(1e6, 2e6)" };
  const hidden = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), seen = (room: number, g: THREE.BufferGeometry, m: THREE.Material) => new Bed(scene, room, [[g, m, null]], "seen", true), cast = (room: number, g: THREE.BufferGeometry) => new Bed(scene, room, [[g, hidden, dark]], "shadow", false);
  return { near: seen(900, dome(52, 0.2, 12, 5, 15), near), far: seen(9000, simple, far), wall: seen(400, hedge(64, 0.11, 5), near), wallFar: seen(2500, block, far), blades: seen(6000, tuft(), all), vines: seen(900, panel(), all), shade: cast(2600, simple), wallShade: cast(700, block) };
};

let beds: Beds | null = null, asked = false, last = { x: 1e9, y: 1e9, z: 0, sx: 1e9, sy: 1e9, plots: "" };
export const tend = (scene: THREE.Scene, plots: Iterable<Plot | null>, shadow: { x: number; y: number; r: number }) => {
  if (!asked) { asked = true; build(scene).then((b) => { beds = b; }, (e) => { console.error("no shrubs", e); }); }
  if (!beds) return;
  const eye = uni.uMe.value, close = [...plots].filter((p): p is Plot => !!p && Math.hypot(p.x - eye.x, p.y - eye.y) < EDGE + 92), sign = close.map((p) => `${p.x},${p.y}`).join(" ");
  if (Math.hypot(eye.x - last.x, eye.y - last.y, eye.z - last.z) < STEP && Math.hypot(shadow.x - last.sx, shadow.y - last.sy) < 4 && sign === last.plots) return;
  last = { x: eye.x, y: eye.y, z: eye.z, sx: shadow.x, sy: shadow.y, plots: sign };
  const all = Object.values(beds) as Bed[], { near, far, wall, wallFar, blades, vines, shade, wallShade } = beds, CEDAR = at("cedar"), BOX = at("box"), PLUME = at("plume"), REED = at("reed"), CLIMBER = at("climber");
  for (const b of all) b.count = 0;
  for (const p of close) for (let k = 0; k < p.count; k += 1) {
    const s = k * ROW, r = p.rows, high = r[s + 3], d = Math.hypot(r[s] - eye.x, r[s + 1] - eye.y, r[s + 2] + high * 0.5 - eye.z);
    if (d > Math.min(EDGE, 95 + 80 * high) + STEP) continue;
    const kind = Math.floor(r[s + 6]) % 16, straight = kind === CEDAR || kind === BOX, put = (b: Bed) => { if (b.count < b.data.length / ROW) { b.data.set(r.subarray(s, s + ROW), b.count * ROW); b.count += 1; } };
    if (kind === PLUME || kind === REED) put(blades); else if (kind === CLIMBER) put(vines);
    else { if (d < SWAP[2] + STEP) put(straight ? wall : near); if (d > SWAP[0] - STEP) put(straight ? wallFar : far); }
    if (d < CAST && kind !== CLIMBER && kind !== PLUME && kind !== REED && Math.hypot(r[s] - shadow.x, r[s + 1] - shadow.y) < shadow.r + 6) put(straight ? wallShade : shade);
  }
  for (const b of all) b.close();
};
