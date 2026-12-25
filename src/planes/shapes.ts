import * as THREE from "three";
import { mergeGeometries, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

type Spot = readonly [x: number, y: number, z: number];
type Ring = readonly [x: number, y: number, tall: number, wide: number, z?: number];
/** What a corner belongs to; the paint in `look.ts` goes by it. */
export const PART = { hull: 0, coat: 1, metal: 2, blade: 3, gear: 4, wing: 5 } as const;
export interface Kind {
  body: THREE.BufferGeometry; long: number; span: number;
  /** Left wing, right wing, tail, top, and the two landing lights. */
  lamps: readonly Spot[];
  /** The row of windows: height, half its height, first and last metre, metres from one to the next. The cockpit begins at `nose`, the painted tail ends at `tail`. */
  row: readonly [number, number, number, number]; pitch: number; nose: readonly [number, number]; tail: number;
}
const parted = (g: THREE.BufferGeometry, part: number, hub: readonly [number, number] = [0, 0]): THREE.BufferGeometry => {
  const flat = g.index ? g.toNonIndexed() : g, n = flat.attributes.position.count;
  for (const name of Object.keys(flat.attributes)) if (name !== "position" && name !== "normal") flat.deleteAttribute(name);
  flat.setAttribute("part", new THREE.Float32BufferAttribute(new Float32Array(n).fill(part), 1));
  flat.setAttribute("hub", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => hub).flat(), 2));
  return flat;
};
const SIDES = 14;
const tube = (rings: readonly Ring[], part: number): THREE.BufferGeometry => {
  const at: number[] = [], index: number[] = [];
  for (const [x, y, tall, wide, z = 0] of rings) for (let k = 0; k < SIDES; k += 1) { const a = k / SIDES * Math.PI * 2; at.push(x, y + Math.cos(a) * tall, z + Math.sin(a) * wide); }
  for (let r = 0; r < rings.length - 1; r += 1) for (let k = 0; k < SIDES; k += 1) { const a = r * SIDES + k, b = r * SIDES + (k + 1) % SIDES; index.push(a, a + SIDES, b, b, a + SIDES, b + SIDES); }
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3)).setIndex(index);
  g.computeVertexNormals();
  return parted(g, part);
};
/** A wing from its root to its tip, both given by the front edge and the depth; `up` says that it stands like a fin. */
const wing = (root: Spot, deep: number, tip: Spot, tail: number, thick: number, part: number, up = false): THREE.BufferGeometry => {
  const cut = ([x, y, z]: Spot, c: number, t: number): number[][] => [[0, 0], [0.12, 0.7], [0.4, 1], [1, 0], [0.4, -0.6], [0.12, -0.5]].map(([a, b]) => (up ? [x - a * c, y, z + b * t] : [x - a * c, y + b * t, z]));
  const a = cut(root, deep, thick), b = cut(tip, tail, thick * tail / deep * 0.8), n = a.length, index: number[] = [];
  for (let k = 0; k < n; k += 1) { const m = (k + 1) % n; index.push(k, m, n + k, m, n + m, n + k); }
  for (let k = 1; k < n - 1; k += 1) index.push(n, n + k, n + k + 1);
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b].flat(), 3)).setIndex(index);
  return parted(toCreasedNormals(g, 0.7), part);
};
const both = (make: (side: 1 | -1) => THREE.BufferGeometry): THREE.BufferGeometry[] => [make(1), make(-1)];
const box = (x: number, y: number, z: number, [a, b, c]: Spot, part: number): THREE.BufferGeometry => parted(new THREE.BoxGeometry(a, b, c).translate(x, y, z), part);
const wheel = (x: number, z: number, r: number, wide: number, high: number): THREE.BufferGeometry[] => [parted(new THREE.CylinderGeometry(r, r, wide, 10).rotateX(Math.PI / 2).translate(x, r, z), PART.gear), box(x, (r + high) / 2, z, [0.18, high - r, 0.18], PART.gear)];
const airscrew = (x: number, y: number, z: number, r: number, blades: number): THREE.BufferGeometry[] => Array.from({ length: blades }, (_, k) => parted(new THREE.BoxGeometry(0.06, r, r * 0.16).translate(0, r / 2, 0).rotateX(k / blades * Math.PI * 2).translate(x, y, z), PART.blade, [y, z]));
/** The wings come out mirrored on one side, so both sides are drawn. */
const joined = (all: THREE.BufferGeometry[]): THREE.BufferGeometry => { const g = mergeGeometries(all); for (const one of all) one.dispose(); g.computeBoundingSphere(); return g; };

const airliner = (): Kind => ({
  long: 38, span: 35.6, row: [3.95, 0.2, -12.5, 14.2], pitch: 0.72, nose: [16.1, 3.95], tail: -12,
  lamps: [[-6.4, 3.9, -17.8], [-6.4, 3.9, 17.8], [-19, 4.6, 0], [2, 5.5, 0], [4, 2.5, -2.6], [4, 2.5, 2.6]],
  body: joined([
    tube([[19, 3.1, 0.02, 0.02], [18.7, 3.12, 0.5, 0.5], [17.8, 3.2, 1.05, 1.05], [16.4, 3.32, 1.55, 1.55], [14.2, 3.4, 1.92, 1.92], [11, 3.4, 2, 1.98], [-8, 3.4, 2, 1.98], [-12.5, 3.72, 1.7, 1.7], [-16.5, 4.3, 0.98, 0.98], [-18.8, 4.6, 0.36, 0.36], [-19, 4.62, 0.02, 0.02]], PART.hull),
    tube([[5.4, 1.9, 0.1, 0.1], [4.4, 1.85, 0.75, 1.5], [-1, 1.8, 0.8, 1.7], [-4.6, 1.95, 0.1, 0.1]], PART.wing),
    ...both((s) => wing([4.6, 2.5, s * 1.6], 7.4, [-5.4, 3.75, s * 17.2], 1.6, 0.46, PART.wing)), ...both((s) => wing([-5.4, 3.75, s * 17.2], 1.6, [-6.7, 5.6, s * 17.8], 0.7, 0.1, PART.coat)),
    ...both((s) => wing([-14.6, 4.7, s * 0.6], 3.6, [-17.9, 5.1, s * 6.2], 1.3, 0.2, PART.wing)), wing([-12.4, 5.1, 0], 6.2, [-17.8, 11.4, 0], 2, 0.24, PART.coat, true),
    ...both((s) => tube([[6.2, 1.72, 0.95, 0.95, s * 5.7], [6, 1.72, 1.14, 1.14, s * 5.7], [4, 1.72, 1.14, 1.14, s * 5.7], [2.4, 1.78, 0.78, 0.78, s * 5.7], [1.3, 1.82, 0.4, 0.4, s * 5.7]], PART.coat)), ...both((s) => tube([[6.1, 1.72, 0.94, 0.94, s * 5.7], [5.2, 1.72, 0.3, 0.3, s * 5.7], [5.6, 1.72, 0.02, 0.02, s * 5.7]], PART.metal)), ...both((s) => box(2.7, 2.6, s * 5.7, [3, 0.9, 0.24], PART.wing)),
    ...wheel(13.6, 0, 0.42, 0.5, 2), ...both((s) => joined(wheel(-1.6, s * 3.6, 0.58, 0.9, 2.4))),
  ]),
});
const turboprop = (): Kind => ({
  long: 31, span: 28.4, row: [3.05, 0.17, -8.5, 11.2], pitch: 0.79, nose: [12.9, 3.05], tail: -9,
  lamps: [[0.4, 4.45, -14.2], [0.4, 4.45, 14.2], [-15.5, 3.6, 0], [0, 4.6, 0], [2.6, 4, -3], [2.6, 4, 3]],
  body: joined([
    tube([[15.5, 2.35, 0.02, 0.02], [15.1, 2.38, 0.5, 0.5], [14, 2.5, 0.95, 0.95], [12.2, 2.65, 1.28, 1.28], [10, 2.7, 1.36, 1.35], [-6, 2.7, 1.36, 1.35], [-10.5, 3.05, 1.02, 1.02], [-14, 3.45, 0.5, 0.5], [-15.5, 3.6, 0.02, 0.02]], PART.hull),
    ...both((s) => wing([2.2, 4.1, 0], 3.1, [1.1, 4.45, s * 14.2], 1.5, 0.34, PART.wing)), wing([-9.6, 3.9, 0], 4.6, [-13.4, 8.1, 0], 2.7, 0.2, PART.coat, true), ...both((s) => wing([-13.2, 8.1, 0], 2.7, [-14, 8.2, s * 4.6], 1.4, 0.16, PART.wing)),
    ...both((s) => tube([[4.9, 3.75, 0.05, 0.05, s * 4.4], [4.5, 3.75, 0.36, 0.36, s * 4.4], [3.4, 3.7, 0.66, 0.6, s * 4.4], [-0.5, 3.6, 0.7, 0.62, s * 4.4], [-3.2, 3.9, 0.12, 0.12, s * 4.4]], PART.coat)), ...both((s) => joined(airscrew(4.45, 3.75, s * 4.4, 2.05, 6))),
    ...wheel(11.6, 0, 0.32, 0.4, 1.6), ...both((s) => joined(wheel(-0.6, s * 4.4, 0.52, 0.6, 3.2))),
  ]),
});
export const small = (): Kind => ({
  long: 8.3, span: 11, row: [1.75, 0.24, -1.5, 1.35], pitch: 0.95, nose: [0.9, 1.72], tail: -1.8,
  lamps: [[0.3, 2.3, -5.5], [0.3, 2.3, 5.5], [-4.2, 1.7, 0], [-3.7, 2.8, 0], [1.1, 2.15, -2.4], [1.1, 2.15, 2.4]],
  body: joined([
    tube([[4, 1.3, 0.02, 0.02], [3.85, 1.3, 0.22, 0.22], [3.7, 1.28, 0.42, 0.44], [2.1, 1.32, 0.52, 0.54], [1.3, 1.5, 0.72, 0.58], [-0.8, 1.52, 0.72, 0.58], [-2, 1.52, 0.42, 0.36], [-4.1, 1.65, 0.12, 0.08], [-4.2, 1.66, 0.02, 0.02]], PART.hull),
    ...both((s) => wing([1.2, 2.18, 0], 1.6, [1, 2.32, s * 5.5], 1.15, 0.13, PART.coat)), ...both((s) => wing([-3.2, 1.68, 0], 1, [-3.35, 1.7, s * 1.7], 0.7, 0.06, PART.wing)), wing([-2.7, 1.7, 0], 1.6, [-3.6, 2.85, 0], 0.75, 0.07, PART.coat, true),
    ...both((s) => box(0.6, 1.55, s * 1.5, [0.12, 0.05, 0.1], PART.metal)), ...airscrew(3.95, 1.3, 0, 0.95, 2),
    ...wheel(2.9, 0, 0.2, 0.16, 0.9), ...both((s) => joined(wheel(0.2, s * 1.15, 0.24, 0.18, 0.9))),
  ]),
});
export const kinds = (): readonly [Kind, Kind, Kind] => [airliner(), turboprop(), small()];
