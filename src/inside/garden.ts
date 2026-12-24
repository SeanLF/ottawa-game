import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { type Box, boxOf, KERB, type Reach, WATER } from "./grove";
import type { Ceiling } from "./lamps";
import { on, type Plate, type Point, type Segment, type Story } from "./plan";
import type { Shell, Spot, Tint } from "./shell";
import type { Hall } from "./style";

type Shells = Record<"wood" | "wall" | "sky" | "lamp" | "water", Shell>;
const BASE = 0.7, RISE = 0.24, RIB = 2.9, BITS = 12, LINES = 5, NONE: [number, number][] = [[0, 0], [0, 0], [0, 0], [0, 0]];
const CLOTH: Tint[] = [[0.72, 0.3, 0.16], [0.8, 0.54, 0.2], [0.18, 0.42, 0.4], [0.86, 0.76, 0.58], [0.42, 0.2, 0.3]];
const bright = (t: Tint, k: number): Tint => [t[0] * k, t[1] * k, t[2] * k];
export interface Leaf { x: number; y: number; z: number; turn: number; size: number }
const vault = (b: Box, ceiling: number) => {
  const { mid, along: [ux, uy], long, span } = b, rise = Math.min(5, span * RISE), at = (a: number, c: number): Point => [mid[0] + ux * a - uy * c, mid[1] + uy * a + ux * c], high = (c: number) => ceiling + BASE + rise * Math.max(0, 1 - (2 * c / span) ** 2);
  return { at, high, long, span, over: (x: number, y: number) => high((y - mid[1]) * ux - (x - mid[0]) * uy) };
};
/** A glass roof on curved timber ribs over an opening, with cloth between some of the ribs. */
export const roof = ({ outer }: Plate, ceiling: number, hall: Hall, { wood, sky, wall }: Shells): void => {
  const h: Plate = { outer, holes: [] };
  const v = vault(boxOf(h.outer), ceiling), half = v.span / 2, ribs = Math.max(2, Math.round(v.long / RIB)), c = (k: number) => -half + (v.span * k) / BITS, spot = (a: number, k: number, more = 0): Spot => [...v.at(a, c(k)), v.high(c(k)) + more];
  for (let k = 0; k < BITS; k += 1) sky.quad([spot(-v.long / 2, k, 0.5), spot(v.long / 2, k, 0.5), spot(v.long / 2, k + 1, 0.5), spot(-v.long / 2, k + 1, 0.5)], [[0, k / BITS], [v.long / 9, k / BITS], [v.long / 9, (k + 1) / BITS], [0, (k + 1) / BITS]], [1, 1, 1]);
  for (let r = 0; r <= ribs; r += 1) {
    const a = -v.long / 2 + (v.long * r) / ribs;
    for (let k = 0; k < BITS; k += 1) { const [p, q] = [spot(a, k), spot(a, k + 1)]; if (on([h], p[0], p[1]) || on([h], q[0], q[1])) wood.box([p[0], p[1], q[0], q[1]], p[2], p[2] + 0.46, 0.2, hall.wood, 0, 1, q[2] - p[2]); }
    if (r % 2 && r < ribs) {
      const wide = v.long / ribs - 0.5, tone = CLOTH[((r - 1) / 2) % CLOTH.length], from = Math.round(BITS * 0.17), to = BITS - from;
      for (let k = from; k < to; k += 1) { const sag = (q: number) => -0.35 - 0.9 * Math.sin(((q - from) / (to - from)) * Math.PI * 3) ** 2, p = [spot(a + 0.25, k, sag(k)), spot(a + 0.25 + wide, k, sag(k)), spot(a + 0.25 + wide, k + 1, sag(k + 1)), spot(a + 0.25, k + 1, sag(k + 1))] as [Spot, Spot, Spot, Spot]; if (p.every(([x, y]) => on([h], x, y))) wall.quad(p, NONE, tone); }
    }
  }
  for (let l = 1; l < LINES; l += 1) { const k = (BITS * l) / LINES, a = v.at(-v.long / 2, -half + (v.span * k) / BITS), b = v.at(v.long / 2, -half + (v.span * k) / BITS), z = v.high(-half + (v.span * k) / BITS) + 0.3; for (let u = 0; u < 1; u += 1 / ribs) { const p: Point = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], q: Point = [a[0] + (b[0] - a[0]) * (u + 1 / ribs), a[1] + (b[1] - a[1]) * (u + 1 / ribs)]; if (on([h], ...p) || on([h], ...q)) wood.box([...p, ...q], z, z + 0.14, 0.1, bright(hall.wood, 1.15)); } }
  h.outer.forEach((p, k) => {
    const q = h.outer[(k + 1) % h.outer.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(l / 1.4));
    wall.wall([...p, ...q], ceiling, ceiling + BASE, bright(hall.wall, 0.9), false);
    for (let i = 0; i < n; i += 1) {
      const to = (u: number): Point => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u], a = to(i / n), b = to((i + 1) / n), ha = v.over(...a) + 0.5, hb = v.over(...b) + 0.5, low = ceiling + BASE;
      if (Math.max(ha, hb) < low + 0.7) { wall.quad([[...a, low], [...b, low], [...b, hb], [...a, ha]], NONE, hall.wall); continue; }
      sky.quad([[...a, low], [...b, low], [...b, hb], [...a, ha]], [[0, 0], [0.15, 0], [0.15, 0.4], [0, 0.4]], [0.92, 0.95, 1]);
      if (i) wood.box([a[0] - 0.05, a[1], a[0] + 0.05, a[1]], low, ha, 0.1, hall.wood);
    }
    wood.box([...p, ...q], ceiling - 0.28, ceiling + 0.02, 0.16, hall.wood);
  });
};
/** Timber planters along the edge of a floor instead of a handrail. Returns where the leaves grow and where they hang. */
export const parapet = (s: Story, hall: Hall, { wood, wall }: Shells): { up: Leaf[]; down: Leaf[] } => {
  const up: Leaf[] = [], down: Leaf[] = [];
  for (const [ax, ay, bx, by] of s.rails) {
    const l = Math.hypot(bx - ax, by - ay);
    if (l < 0.05) continue;
    const ux = (bx - ax) / l, uy = (by - ay) / l, side = on(s.plates, (ax + bx) / 2 - uy * 0.4, (ay + by) / 2 + ux * 0.4) ? 1 : -1, n: Point = [-uy * side, ux * side], line: Segment = [ax + n[0] * 0.14, ay + n[1] * 0.14, bx + n[0] * 0.14, by + n[1] * 0.14];
    for (const [z, high] of [[0, 0.3], [0.32, 0.3], [0.64, 0.14]]) wood.box(line, s.floor + z, s.floor + z + high, z > 0.6 ? 0.52 : 0.44, bright(hall.rail, z > 0.6 ? 1.3 : 1));
    wall.box(line, s.floor + 0.76, s.floor + 0.785, 0.34, [0.09, 0.06, 0.04]);
    for (let d = 0.2; d < l; d += 0.42) {
      const k = up.length, x = line[0] + ux * d, y = line[1] + uy * d;
      up.push({ x, y, z: s.floor + 0.77, turn: k * 2.4, size: 0.75 + ((k * 7) % 5) * 0.11 });
      if (k % 2) down.push({ x: x - n[0] * 0.26, y: y - n[1] * 0.26, z: s.floor + 0.8, turn: Math.atan2(-n[1], -n[0]), size: 0.8 + ((k * 3) % 7) * 0.12 });
    }
  }
  return { up, down };
};
/** The stream: a low timber edge to sit on, moving water, leaves along the water. */
export const stream = (all: readonly Reach[], z: number, hall: Hall, { wood, water, wall }: Shells): Leaf[] => {
  const leaves: Leaf[] = [];
  let run = 0;
  for (const { line } of all) {
    const side = line.map((p, k): Point => { const a = line[Math.max(0, k - 1)], b = line[Math.min(line.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }), last = line.length - 1, wide = (k: number) => WATER * (0.72 + 0.28 * Math.sin(k * 0.9 + z)) * (k === 0 || k === last ? 0.7 : 1);
    const at = (k: number, off: number, h: number): Spot => [line[k][0] + side[k][0] * off, line[k][1] + side[k][1] * off, z + h], full = WATER + KERB;
    for (let k = 0; k < last; k += 1) {
      water.quad([at(k, -wide(k), 0.2), at(k + 1, -wide(k + 1), 0.2), at(k + 1, wide(k + 1), 0.2), at(k, wide(k), 0.2)], [[run, 0], [run + 0.5, 0], [run + 0.5, 1], [run, 1]], [1, 1, 1]);
      run += 0.5;
      for (const e of [-1, 1]) {
        const inner = (q: number, h: number) => at(q, e * wide(q), h), outer = (q: number, h: number) => at(q, e * full, h), order = <T>(q: T[]) => (e > 0 ? q : [...q].reverse()) as [T, T, T, T];
        wood.quad(order([inner(k, 0.34), inner(k + 1, 0.34), outer(k + 1, 0.34), outer(k, 0.34)]), [[run, 0], [run + 0.5, 0], [run + 0.5, 0.3], [run, 0.3]], bright(hall.wood, 1.25));
        wood.quad(order([outer(k, 0.34), outer(k + 1, 0.34), outer(k + 1, 0), outer(k, 0)]), [[run, 0], [run + 0.5, 0], [run + 0.5, 0.3], [run, 0.3]], bright(hall.wood, 0.75));
        wall.quad(order([inner(k, 0.16), inner(k + 1, 0.16), inner(k + 1, 0.34), inner(k, 0.34)]), NONE, [0.16, 0.13, 0.09]);
        if (k % 2 === (e > 0 ? 0 : 1)) { const [x, y] = at(k, e * (wide(k) + 0.04), 0); leaves.push({ x, y, z: z + 0.2, turn: k * 2.1, size: 0.8 + ((k * 5) % 7) * 0.09 }); }
      }
    }
    for (const k of [0, last]) wood.box([...(at(k, -full, 0).slice(0, 2) as Point), ...(at(k, full, 0).slice(0, 2) as Point)], z, z + 0.36, 0.26, bright(hall.wood, 1.1));
  }
  return leaves;
};
const LEAVES: Tint[] = [[0.1, 0.24, 0.07], [0.17, 0.33, 0.1], [0.24, 0.4, 0.13], [0.09, 0.2, 0.1]];
const blade = (long: number, wide: number, tone: Tint, bend: number): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, -wide / 2, long * 0.55, bend * 0.4, wide / 2, long * 0.55, bend * 0.4, 0, long, bend], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 0.8, 0.6, -0.3, 0.85, 0.4, 0.3, 0.85, 0.4, 0, 0.9, 0.3], 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute([0.45, 0.95, 0.95, 1.25].flatMap((v) => bright(tone, v)), 3));
  g.setIndex([0, 2, 1, 1, 2, 3]);
  return g;
};
const tuft = (): THREE.BufferGeometry => mergeGeometries(Array.from({ length: 15 }, (_, k) => blade(0.3 + (k % 4) * 0.09, 0.1 + (k % 3) * 0.02, LEAVES[k % 4], 0.16 + (k % 5) * 0.05).rotateX(0.25 + (k % 3) * 0.22).rotateY(k * 2.4)));
const vine = (): THREE.BufferGeometry => mergeGeometries([-0.14, 0.02, 0.17].flatMap((off, row) => Array.from({ length: 7 + row }, (_, k) => blade(0.17, 0.11, LEAVES[(k + row) % 4], 0.05).rotateX(2.2 + (k % 2) * 0.5).rotateY((k % 2 ? 1 : -1) * (0.5 + (k % 3) * 0.3)).translate(off + Math.sin(k * 1.3 + row) * 0.04, -k * (0.12 + row * 0.02), 0.05 + 0.03 * Math.sin(k))))).rotateY(Math.PI / 2);
/** All leaves of one floor that are not on a tree. */
export const leaves = (up: readonly Leaf[], down: readonly Leaf[]): THREE.InstancedMesh[] => {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), m = new THREE.Matrix4(), q = new THREE.Quaternion(), top = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3();
  return ([[tuft(), up], [vine(), down]] as const).filter(([, list]) => list.length).map(([g, list]) => {
    const mesh = new THREE.InstancedMesh(g, material, list.length);
    list.forEach((l, k) => { mesh.setMatrixAt(k, m.compose(at.set(l.x, l.z, -l.y), q.setFromAxisAngle(top, l.turn), size.setScalar(l.size))); });
    mesh.frustumCulled = false;
    return mesh;
  });
};
/** Paper lanterns under the ceiling of the halls. */
export const lanterns = (above: Ceiling | undefined, ceiling: number, hall: Hall, { wood }: Shells): THREE.InstancedMesh | null => {
  const at = above?.lamps ?? [], m = new THREE.Matrix4();
  if (!at.length) return null;
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(...bright(hall.lamp, 1.7)) }), at.length);
  at.forEach(([x, y], k) => { const r = 0.17 + (k % 3) * 0.05, drop = 0.42 + (k % 4) * 0.13; mesh.setMatrixAt(k, m.makeScale(r, r * 0.86, r).setPosition(x, ceiling - drop - r, -y)); wood.box([x - 0.008, y, x + 0.008, y], ceiling - drop, ceiling, 0.016, [0.12, 0.08, 0.05]); });
  mesh.frustumCulled = false;
  return mesh;
};
/** A striped canvas over a shop front. */
export const awning = (a: Segment, n: Point, z: number, tone: Tint, { wall, wood }: Shells): void => {
  const l = Math.hypot(a[2] - a[0], a[3] - a[1]), many = Math.max(1, Math.round(l / 0.45)), at = (u: number, off: number, h: number): Spot => [a[0] + (a[2] - a[0]) * u + n[0] * off, a[1] + (a[3] - a[1]) * u + n[1] * off, z + h];
  if (l < 1.2) return;
  for (let k = 0; k < many; k += 1) {
    const [u, w] = [k / many, (k + 1) / many], c: Tint = k % 2 ? [0.84, 0.74, 0.56] : bright(tone, 1.25);
    wall.quad([at(u, 0.2, 0.3), at(w, 0.2, 0.3), at(w, 1.05, -0.12), at(u, 1.05, -0.12)], NONE, c);
    wall.quad([at(u, 1.05, -0.12), at(w, 1.05, -0.12), at(w, 1.06, -0.3), at(u, 1.06, -0.3)], NONE, bright(c, 0.85));
  }
  const [p, q] = [at(0, 1.04, 0), at(1, 1.04, 0)];
  wood.box([p[0], p[1], q[0], q[1]], z - 0.15, z - 0.11, 0.05, [0.4, 0.25, 0.13]);
};
