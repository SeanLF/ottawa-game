import * as THREE from "three";
import { patch } from "../core/core";
import { type Hull, hulls, ribs } from "./hulls.ts";
import { cutter } from "./police.ts";
import { boats as strokes } from "./stroke.ts";

export type { Hull };

export type Tone = [r: number, g: number, b: number];
export interface Shape {
  at: number[];
  tone: number[];
  index: number[];
}
export const quad = (h: Shape, p: [number, number, number][], tone: Tone) => {
  const o = h.at.length / 3;
  for (const [x, y, z] of p) {
    h.at.push(x, z, -y);
    h.tone.push(...tone);
  }
  for (let k = 2; k < p.length; k += 1) h.index.push(o, o + k - 1, o + k);
};
export const box = (
  h: Shape,
  [ax, ay, az]: [number, number, number],
  [bx, by, bz]: [number, number, number],
  tone: Tone,
) => {
  const c = (i: number, j: number, k: number): [number, number, number] => [i ? bx : ax, j ? by : ay, k ? bz : az];
  for (const f of [
    [c(0, 0, 0), c(0, 0, 1), c(0, 1, 1), c(0, 1, 0)],
    [c(1, 0, 0), c(1, 1, 0), c(1, 1, 1), c(1, 0, 1)],
    [c(0, 0, 0), c(1, 0, 0), c(1, 0, 1), c(0, 0, 1)],
    [c(0, 1, 0), c(0, 1, 1), c(1, 1, 1), c(1, 1, 0)],
    [c(0, 0, 1), c(1, 0, 1), c(1, 1, 1), c(0, 1, 1)],
    [c(0, 0, 0), c(0, 1, 0), c(1, 1, 0), c(1, 0, 0)],
  ])
    quad(h, f, tone);
};
export const hull = (h: Shape, form: Hull, out: Tone, inner: Tone, rim: Tone) => {
  const r = ribs(form);
  if (form.blunt) quad(h, r[0], out); // a stern that is cut off is closed with a board
  for (let i = 1; i < r.length; i += 1)
    for (let j = 1; j < r[i].length; j += 1) {
      const [a, b, c, d] = [r[i - 1][j - 1], r[i][j - 1], r[i][j], r[i - 1][j]],
        tuck = (p: [number, number, number]): [number, number, number] => [p[0] * 0.985, p[1] * 0.93, p[2] + 0.018];
      quad(h, [a, d, c, b], out);
      quad(h, [tuck(a), tuck(b), tuck(c), tuck(d)], inner);
    }
  for (let i = 1; i < r.length; i += 1)
    for (const j of [0, r[i].length - 1]) {
      const a = r[i - 1][j],
        b = r[i][j],
        s = j ? 1 : -1;
      quad(
        h,
        [
          [a[0], a[1] - s * 0.05, a[2] + 0.03],
          [b[0], b[1] - s * 0.05, b[2] + 0.03],
          [b[0], b[1] + s * 0.02, b[2] + 0.03],
          [a[0], a[1] + s * 0.02, a[2] + 0.03],
        ],
        rim,
      );
      quad(
        h,
        [
          [a[0], a[1] + s * 0.02, a[2] - 0.03],
          [b[0], b[1] + s * 0.02, b[2] - 0.03],
          [b[0], b[1] + s * 0.02, b[2] + 0.03],
          [a[0], a[1] + s * 0.02, a[2] + 0.03],
        ],
        rim,
      );
    }
};
export const floor = (h: Shape, form: Hull, z: number, tone: Tone) => {
  const wide = ribs(form).map((r): [number, number] => {
    const k = r.findIndex((p) => p[2] <= z);
    if (k < 1) return [r[0][0], 0];
    const [, ay, az] = r[k - 1],
      [, by, bz] = r[k],
      t = (az - z) / (az - bz || 1);
    return [r[0][0] * 0.985, Math.abs(ay + (by - ay) * t) * 0.95];
  });
  for (let i = 1; i < wide.length; i += 1) {
    const [a, p] = wide[i - 1],
      [b, q] = wide[i];
    if (Math.min(p, q) > 0.01)
      quad(
        h,
        [
          [a, -p, z],
          [b, -q, z],
          [b, q, z],
          [a, p, z],
        ],
        tone,
      );
  }
};
/** How far a bench at a place and height reaches to each side without going through the hull. */
const inside = (form: Hull, x: number, z: number): number => {
  const all = ribs(form, 60),
    r = all.reduce((a, b) => (Math.abs(b[0][0] - x) < Math.abs(a[0][0] - x) ? b : a)),
    k = r.findIndex((p) => p[2] <= z);
  return k < 1 ? 0 : Math.abs(r[k][1]) * 0.93;
};
const CEDAR: Tone = [0.36, 0.19, 0.085],
  ASH: Tone = [0.52, 0.37, 0.21],
  RED: Tone = [0.42, 0.055, 0.035],
  GREEN: Tone = [0.05, 0.16, 0.1],
  CREAM: Tone = [0.68, 0.63, 0.52],
  YELLOW: Tone = [0.62, 0.36, 0.06],
  GLASS: Tone = [0.1, 0.15, 0.16],
  DARK: Tone = [0.06, 0.06, 0.06];
/** Where the locks of the rowboat are, from the same rows as its oars. */
const oars = { at: strokes.rowing.seat[0] - strokes.rowing.rest[0][6], lock: strokes.rowing.rest[0][4] };
const shapes: Record<string, (h: Shape) => void> = {
  "police-boat": (h) => {
    cutter(h);
  },
  canoe: (h) => {
    hull(h, hulls.canoe, RED, CEDAR, ASH);
    floor(h, hulls.canoe, 0.135, CEDAR);
    for (const [x, w] of [
      [-1.35, 0.31],
      [1.25, 0.33],
    ])
      box(h, [x - 0.12, -w, 0.27], [x + 0.12, w, 0.3], ASH);
    box(h, [-0.03, -0.42, 0.33], [0.03, 0.42, 0.36], ASH);
  },
  kayak: (h) => {
    hull(h, hulls.kayak, YELLOW, YELLOW, DARK);
    floor(h, hulls.kayak, 0.115, DARK);
    for (const [a, b] of [
      [-2.15, -0.45],
      [0.55, 2.15],
    ])
      for (let k = 0; k < 6; k += 1) {
        const u = a + ((b - a) * k) / 6,
          v = a + ((b - a) * (k + 1)) / 6,
          w = (x: number) => 0.31 * (1 - Math.abs(x / 2.2) ** 1.7) ** 0.75,
          z = (x: number) => 0.27 + 0.1 * Math.abs(x / 2.2) ** 3;
        quad(
          h,
          [
            [u, -w(u), z(u)],
            [v, -w(v), z(v)],
            [v, 0, z(v) + 0.06],
            [u, 0, z(u) + 0.06],
          ],
          YELLOW,
        );
        quad(
          h,
          [
            [u, 0, z(u) + 0.06],
            [v, 0, z(v) + 0.06],
            [v, w(v), z(v)],
            [u, w(u), z(u)],
          ],
          YELLOW,
        );
      }
  },
  rowing: (h) => {
    hull(h, hulls.rowing, GREEN, ASH, CREAM);
    floor(h, hulls.rowing, 0.16, CEDAR);
    for (const x of [-1.5, -0.9, 0.1, 0.7]) {
      const half = Math.min(inside(hulls.rowing, x - 0.14, 0.32), inside(hulls.rowing, x + 0.14, 0.32));
      box(h, [x - 0.14, -half, 0.32], [x + 0.14, half, 0.355], ASH);
    }
    for (const s of [-1, 1]) {
      const y = s * oars.lock;
      box(h, [oars.at - 0.05, y - 0.022, 0.5], [oars.at + 0.05, y + 0.022, 0.535], ASH);
      for (const x of [-0.034, 0.024])
        box(h, [oars.at + x, y - 0.008, 0.535], [oars.at + x + 0.01, y + 0.008, 0.6], DARK);
    }
  },
  tour: (h) => {
    hull(h, { long: 17, wide: 4, deep: 1.05, lift: 0.3, blunt: 0.82, full: 4.5 }, CREAM, ASH, CEDAR);
    box(h, [-7.4, -1.72, 0.7], [6.2, 1.72, 0.78], ASH);
    for (const s of [-1, 1]) {
      box(h, [-6.9, s * 1.66 - 0.03, 0.78], [5.4, s * 1.66 + 0.03, 1.3], CEDAR);
      for (let x = -6.9; x < 5.5; x += 1.36)
        box(h, [x - 0.05, s * 1.66 - 0.05, 1.3], [x + 0.05, s * 1.66 + 0.05, 2.35], CEDAR);
    }
    box(h, [5.36, -1.66, 0.78], [5.42, 1.66, 2.35], GLASS);
    box(h, [-7.2, -1.86, 2.35], [5.8, 1.86, 2.47], CREAM);
    for (let x = -6.2; x < 4.4; x += 1.2)
      for (const s of [-1, 1]) {
        box(h, [x - 0.2, s * 0.5, 0.78], [x + 0.2, s * 1.5, 1.2], ASH);
        box(h, [x - 0.24, s * 0.5, 1.2], [x - 0.18, s * 1.5, 1.6], ASH);
      }
  },
};
/** The coat of everything here that is made of `box` and `quad`. */
export const coat = patch(
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }),
  "boat",
  "",
  "",
  "",
  { color_fragment: "ploughed = 1.0;" },
);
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
