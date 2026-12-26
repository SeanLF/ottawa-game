import * as THREE from "three";
import { patch } from "../core";

export type Tone = [r: number, g: number, b: number];
export interface Shape { at: number[]; tone: number[]; index: number[] }
export const quad = (h: Shape, p: [number, number, number][], tone: Tone) => { const o = h.at.length / 3; for (const [x, y, z] of p) { h.at.push(x, z, -y); h.tone.push(...tone); } for (let k = 2; k < p.length; k += 1) h.index.push(o, o + k - 1, o + k); };
export const box = (h: Shape, [ax, ay, az]: [number, number, number], [bx, by, bz]: [number, number, number], tone: Tone) => {
  const c = (i: number, j: number, k: number): [number, number, number] => [i ? bx : ax, j ? by : ay, k ? bz : az];
  for (const f of [[c(0, 0, 0), c(0, 0, 1), c(0, 1, 1), c(0, 1, 0)], [c(1, 0, 0), c(1, 1, 0), c(1, 1, 1), c(1, 0, 1)], [c(0, 0, 0), c(1, 0, 0), c(1, 0, 1), c(0, 0, 1)], [c(0, 1, 0), c(0, 1, 1), c(1, 1, 1), c(1, 1, 0)], [c(0, 0, 1), c(1, 0, 1), c(1, 1, 1), c(0, 1, 1)], [c(0, 0, 0), c(0, 1, 0), c(1, 1, 0), c(1, 0, 0)]]) quad(h, f, tone);
};
export interface Hull { long: number; wide: number; deep: number; lift: number; blunt: number; full: number }
export const ribs = ({ long, wide, deep, lift, blunt, full }: Hull, cuts = 14, sides = 8): [x: number, y: number, z: number][][] => Array.from({ length: cuts + 1 }, (_, i) => {
  const t = (i / cuts) * 2 - 1, half = (wide / 2) * Math.max(t < 0 ? blunt : 0, (1 - Math.abs(t) ** full) ** 0.75), high = deep + lift * Math.abs(t) ** 3, low = (deep * 0.55) * Math.abs(t) ** 6;
  return Array.from({ length: sides + 1 }, (_, j) => { const a = Math.PI * (j / sides); return [t * long / 2, -Math.cos(a) * half, high - (high - low) * Math.sin(a) ** 0.6]; });
});
export const hull = (h: Shape, form: Hull, out: Tone, inner: Tone, rim: Tone) => {
  const r = ribs(form);
  if (form.blunt) quad(h, r[0], out); // a stern that is cut off is closed with a board
  for (let i = 1; i < r.length; i += 1) for (let j = 1; j < r[i].length; j += 1) {
    const [a, b, c, d] = [r[i - 1][j - 1], r[i][j - 1], r[i][j], r[i - 1][j]], tuck = (p: [number, number, number]): [number, number, number] => [p[0] * 0.985, p[1] * 0.93, p[2] + 0.018];
    quad(h, [a, d, c, b], out);
    quad(h, [tuck(a), tuck(b), tuck(c), tuck(d)], inner);
  }
  for (let i = 1; i < r.length; i += 1) for (const j of [0, r[i].length - 1]) { const a = r[i - 1][j], b = r[i][j], s = j ? 1 : -1; quad(h, [[a[0], a[1] - s * 0.05, a[2] + 0.03], [b[0], b[1] - s * 0.05, b[2] + 0.03], [b[0], b[1] + s * 0.02, b[2] + 0.03], [a[0], a[1] + s * 0.02, a[2] + 0.03]], rim); quad(h, [[a[0], a[1] + s * 0.02, a[2] - 0.03], [b[0], b[1] + s * 0.02, b[2] - 0.03], [b[0], b[1] + s * 0.02, b[2] + 0.03], [a[0], a[1] + s * 0.02, a[2] + 0.03]], rim); }
};
export const floor = (h: Shape, form: Hull, z: number, tone: Tone) => {
  const wide = ribs(form).map((r): [number, number] => { const k = r.findIndex((p) => p[2] <= z); if (k < 1) return [r[0][0], 0]; const [, ay, az] = r[k - 1], [, by, bz] = r[k], t = (az - z) / (az - bz || 1); return [r[0][0] * 0.985, Math.abs(ay + (by - ay) * t) * 0.95]; });
  for (let i = 1; i < wide.length; i += 1) { const [a, p] = wide[i - 1], [b, q] = wide[i]; if (p + q > 0.02) quad(h, [[a, -p, z], [b, -q, z], [b, q, z], [a, p, z]], tone); }
};
const CEDAR: Tone = [0.36, 0.19, 0.085], ASH: Tone = [0.52, 0.37, 0.21], RED: Tone = [0.42, 0.055, 0.035], GREEN: Tone = [0.05, 0.16, 0.10], CREAM: Tone = [0.68, 0.63, 0.52], YELLOW: Tone = [0.62, 0.36, 0.06], GLASS: Tone = [0.10, 0.15, 0.16], DARK: Tone = [0.06, 0.06, 0.06];
const shapes: Record<string, (h: Shape) => void> = {
  canoe: (h) => { hull(h, { long: 5, wide: 0.92, deep: 0.36, lift: 0.2, blunt: 0, full: 2.2 }, RED, CEDAR, ASH); floor(h, { long: 5, wide: 0.92, deep: 0.36, lift: 0.2, blunt: 0, full: 2.2 }, 0.135, CEDAR); for (const x of [-1.35, 1.25]) box(h, [x - 0.12, -0.36, 0.27], [x + 0.12, 0.36, 0.3], ASH); box(h, [-0.03, -0.44, 0.33], [0.03, 0.44, 0.36], ASH); },
  kayak: (h) => { hull(h, { long: 4.4, wide: 0.64, deep: 0.26, lift: 0.1, blunt: 0, full: 1.7 }, YELLOW, YELLOW, DARK); for (const [a, b] of [[-2.15, -0.45], [0.55, 2.15]]) for (let k = 0; k < 6; k += 1) { const u = a + (b - a) * k / 6, v = a + (b - a) * (k + 1) / 6, w = (x: number) => 0.31 * (1 - Math.abs(x / 2.2) ** 1.7) ** 0.75, z = (x: number) => 0.27 + 0.1 * Math.abs(x / 2.2) ** 3; quad(h, [[u, -w(u), z(u)], [v, -w(v), z(v)], [v, 0, z(v) + 0.06], [u, 0, z(u) + 0.06]], YELLOW); quad(h, [[u, 0, z(u) + 0.06], [v, 0, z(v) + 0.06], [v, w(v), z(v)], [u, w(u), z(u)]], YELLOW); } },
  rowing: (h) => { hull(h, { long: 3.9, wide: 1.4, deep: 0.5, lift: 0.14, blunt: 0.62, full: 2.4 }, GREEN, ASH, CREAM); floor(h, { long: 3.9, wide: 1.4, deep: 0.5, lift: 0.14, blunt: 0.62, full: 2.4 }, 0.16, CEDAR); for (const x of [-1.5, -0.9, 0.1, 0.7]) box(h, [x - 0.14, -0.58, 0.32], [x + 0.14, 0.58, 0.355], ASH); for (const s of [-1, 1]) box(h, [0, s * 0.66, 0.52], [0.05, s * 1.9, 0.55], ASH); },
  tour: (h) => {
    hull(h, { long: 17, wide: 4, deep: 1.05, lift: 0.3, blunt: 0.82, full: 4.5 }, CREAM, ASH, CEDAR);
    box(h, [-7.4, -1.72, 0.7], [6.2, 1.72, 0.78], ASH);
    for (const s of [-1, 1]) { box(h, [-6.9, s * 1.66 - 0.03, 0.78], [5.4, s * 1.66 + 0.03, 1.3], CEDAR); for (let x = -6.9; x < 5.5; x += 1.36) box(h, [x - 0.05, s * 1.66 - 0.05, 1.3], [x + 0.05, s * 1.66 + 0.05, 2.35], CEDAR); }
    box(h, [5.36, -1.66, 0.78], [5.42, 1.66, 2.35], GLASS);
    box(h, [-7.2, -1.86, 2.35], [5.8, 1.86, 2.47], CREAM);
    for (let x = -6.2; x < 4.4; x += 1.2) for (const s of [-1, 1]) { box(h, [x - 0.2, s * 0.5, 0.78], [x + 0.2, s * 1.5, 1.2], ASH); box(h, [x - 0.24, s * 0.5, 1.2], [x - 0.18, s * 1.5, 1.6], ASH); }
  },
};
/** The coat of everything here that is made of `box` and `quad`. */
export const coat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), "boat", "", "", "", { color_fragment: "ploughed = 1.0;" });
/** A shape as a geometry of flat faces, each with its colour. */
export const solid = (draw: (h: Shape) => void): THREE.BufferGeometry => {
  const h: Shape = { at: [], tone: [], index: [] };
  draw(h);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(h.at, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(h.tone, 3));
  g.setIndex(h.index);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
};
export const boat = (name: string, room: number): THREE.InstancedMesh => {
  const m = new THREE.InstancedMesh(solid(shapes[name]), coat, room);
  m.frustumCulled = false;
  m.castShadow = m.receiveShadow = true;
  m.count = 0;
  return m;
};
