import type * as THREE from "three";
import { box, floor, type Hull, hull, quad, type Shape, solid, type Tone } from "../water/boats";

const TAR: Tone = [0.055, 0.045, 0.038],
  HOLD: Tone = [0.1, 0.08, 0.06],
  OCHRE: Tone = [0.42, 0.24, 0.09],
  DECK: Tone = [0.27, 0.225, 0.165],
  CREAM: Tone = [0.62, 0.58, 0.47],
  WHITE: Tone = [0.68, 0.67, 0.62],
  GREEN: Tone = [0.06, 0.13, 0.09],
  RED: Tone = [0.36, 0.06, 0.04],
  PANE: Tone = [0.05, 0.065, 0.07],
  SOOT: Tone = [0.03, 0.03, 0.03],
  HEWN: Tone = [0.25, 0.19, 0.125],
  BARK: Tone = [0.13, 0.095, 0.065],
  CUT: Tone = [0.46, 0.34, 0.2],
  ROPE: Tone = [0.36, 0.29, 0.18];
type Point = [x: number, y: number, z: number];
const dice = (a: number, b: number): number => Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1,
  tint = ([r, g, b]: Tone, by: number): Tone => [r * by, g * by, b * by];
/** A round timber or pipe from one point to another. */
const tube = (h: Shape, a: Point, b: Point, r: number, side: Tone, end: Tone = side, sides = 8): void => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    l = Math.hypot(...d) || 1,
    [x, y, z] = d.map((v) => v / l),
    u: Point = Math.abs(z) > 0.9 ? [1, 0, 0] : [-y / Math.hypot(x, y), x / Math.hypot(x, y), 0],
    v: Point = [y * u[2] - z * u[1], z * u[0] - x * u[2], x * u[1] - y * u[0]];
  const on = (p: Point, k: number): Point => {
      const t = (k / sides) * 2 * Math.PI,
        c = Math.cos(t) * r,
        s = Math.sin(t) * r;
      return [p[0] + u[0] * c + v[0] * s, p[1] + u[1] * c + v[1] * s, p[2] + u[2] * c + v[2] * s];
    },
    ring = Array.from({ length: sides }, (_, k) => k);
  for (const k of ring) quad(h, [on(a, k), on(a, k + 1), on(b, k + 1), on(b, k)], side);
  quad(
    h,
    ring.map((k) => on(a, sides - k)),
    end,
  );
  quad(
    h,
    ring.map((k) => on(b, k)),
    end,
  );
};
/** A square timber from one point to another, upright or slanting. */
const spar = (h: Shape, a: Point, b: Point, r: number, tone: Tone): void => tube(h, a, b, r, tone, tone, 4);
const windows = (
  h: Shape,
  from: number,
  to: number,
  side: number,
  low: number,
  high: number,
  wide: number,
  each: number,
): void => {
  for (let x = from; x + wide <= to; x += each) box(h, [x, side - 0.02, low], [x + wide, side + 0.02, high], PANE);
};

/** What stands on a boat is measured from a deck at 1.5 or 1.75 m, and then lifted onto the deck its hull has. */
const RISE = { barge: 0.75, steamer: 0.4 },
  lifted =
    (by: number, draw: (h: Shape) => void) =>
    (h: Shape): void => {
      const from = h.at.length;
      draw(h);
      for (let k = from + 1; k < h.at.length; k += 3) h.at[k] += by;
    };
const BARGE: Hull = { long: 26, wide: 5.8, deep: 2.5, lift: 0.4, blunt: 0.74, full: 7 },
  STEAMER: Hull = { long: 28, wide: 5.6, deep: 2.4, lift: 0.6, blunt: 0.58, full: 3.6 };
/** A canal barge: a tarred box with a round bow, its hold in the middle, the cabin of the family that sails it at the stern. */
const bargeTop = (h: Shape): void => {
  for (const s of [-1, 1]) box(h, [-5.8, s * 2.52 - 0.05, 1.5], [10.9, s * 2.52 + 0.05, 1.72], OCHRE);
  box(h, [-11.6, -1.7, 1.5], [-8, 1.7, 3.2], CREAM);
  box(h, [-11.8, -1.9, 3.2], [-7.8, 1.9, 3.32], TAR);
  for (const s of [-1, 1]) windows(h, -11, -8.4, s * 1.71, 2.2, 2.75, 0.55, 1.2);
  box(h, [-8.02, -0.4, 1.5], [-7.96, 0.35, 2.95], GREEN);
  tube(h, [-10.8, 0.9, 3.3], [-10.8, 0.9, 4.2], 0.09, SOOT);
  spar(h, [-12.9, 0, 2.6], [-11.7, 0, 2.75], 0.07, HEWN);
  box(h, [-13.1, -0.08, 0.2], [-12.7, 0.08, 2.7], HEWN);
  for (const [x, y] of [
    [-12.2, 1.9],
    [-12.2, -1.9],
    [11.4, 1.1],
    [11.4, -1.1],
  ])
    tube(h, [x, y, 1.4], [x, y, 2.15], 0.12, HEWN);
};
/** A small steamer of the canal: a house from side to side on the main deck, a walk with a bench over it, the wheelhouse before the funnel. */
const steamerTop = (h: Shape): void => {
  box(h, [-10, -2, 1.75], [7, 2, 4.05], WHITE);
  for (const s of [-1, 1]) {
    windows(h, -9.3, 6.8, s * 2.01, 2.75, 3.6, 0.75, 1.3);
    box(h, [-10, s * 2.01 - 0.02, 2.4], [7, s * 2.01 + 0.02, 2.5], GREEN);
    for (let x = -11; x < 9.4; x += 2.5) spar(h, [x, s * 2.45, 1.8], [x, s * 2.45, 4.05], 0.06, WHITE);
  }
  box(h, [6.98, -0.45, 1.75], [7.05, 0.45, 3.75], HEWN);
  box(h, [-11.4, -2.65, 4.05], [9.2, 2.65, 4.2], GREEN);
  quad(
    h,
    [
      [-11.3, -2.55, 4.22],
      [9.1, -2.55, 4.22],
      [9.1, 2.55, 4.22],
      [-11.3, 2.55, 4.22],
    ],
    DECK,
  );
  for (const s of [-1, 1]) box(h, [-11.4, s * 2.6 - 0.04, 4.2], [9.2, s * 2.6 + 0.04, 4.95], WHITE);
  box(h, [-11.4, -2.6, 4.2], [-11.32, 2.6, 4.95], WHITE);
  box(h, [9.12, -2.6, 4.2], [9.2, 2.6, 4.95], WHITE);
  box(h, [-7.5, -1.3, 4.2], [2.2, 1.3, 6.2], WHITE);
  box(h, [-7.8, -1.6, 6.2], [2.5, 1.6, 6.3], GREEN);
  for (const s of [-1, 1]) {
    windows(h, -7, 2, s * 1.31, 5.05, 5.75, 0.7, 1.35);
    box(h, [-7, s * 1.95 - 0.2, 4.2], [2, s * 1.95 + 0.2, 4.65], HEWN);
  }
  box(h, [4.1, -1.2, 4.2], [6.5, 1.2, 5.3], WHITE);
  box(h, [4.15, -1.15, 5.3], [6.45, 1.15, 6.35], PANE);
  box(h, [3.8, -1.5, 6.35], [6.8, 1.5, 6.47], GREEN);
  for (const x of [4.12, 5.3, 6.48])
    for (const s of [-1, 1]) box(h, [x - 0.05, s * 1.18 - 0.05, 5.3], [x + 0.05, s * 1.18 + 0.05, 6.35], WHITE);
  tube(h, [FUNNEL[0], 0, 4.2], [FUNNEL[0], 0, FUNNEL[2] - RISE.steamer], 0.44, SOOT, SOOT, 12);
  tube(h, [FUNNEL[0], 0, 8.1], [FUNNEL[0], 0, 8.6], 0.455, RED, RED, 12);
  tube(h, [8, 0, 4.2], [8, 0, 10.6], 0.07, HEWN);
  tube(h, [-11.2, 0, 4.2], [-11.7, 0, 7.4], 0.035, HEWN);
  quad(
    h,
    [
      [-11.55, 0, 6.5],
      [-13, 0.12, 6.3],
      [-13, 0.12, 7.1],
      [-11.68, 0, 7.3],
    ],
    RED,
  );
};
/** Where the smoke of the steamer comes out, over its keel. */
export const FUNNEL: Point = [3.1, 0, 9.5 + RISE.steamer];
/** A crane of timber: a mast, two legs behind it, a boom over the water with a tub on its rope, and the winch. */
const crane = (h: Shape): void => {
  spar(h, [0, 0, 0], [0, 0, 7.6], 0.2, HEWN);
  spar(h, [0.25, 0, 0.7], [7.4, 0, 7], 0.15, HEWN);
  for (const s of [-1, 1]) {
    spar(h, [-3.6, s * 2.6, 0], [0, 0, 7.4], 0.13, HEWN);
    spar(h, [-3.8, s * 2.75, 0.1], [0.3, 0, 0.1], 0.13, HEWN);
    box(h, [-1.5, s * 0.62 - 0.06, 0], [-0.7, s * 0.62 + 0.06, 1.15], HEWN);
  }
  tube(h, [-1.1, -0.6, 0.85], [-1.1, 0.6, 0.85], 0.2, ROPE, HEWN);
  spar(h, [0, 0, 7.5], [7.4, 0, 7], 0.025, ROPE);
  spar(h, [7.35, 0, 7], [7.35, 0, 3.4], 0.025, ROPE);
  spar(h, [-1.1, 0, 1], [0, 0, 7.3], 0.025, ROPE);
  tube(h, [7.35, 0, 2.6], [7.35, 0, 3.35], 0.46, HEWN, SOOT, 10);
};
/** Cordwood: a stack four metres long, the logs across it. */
const cordwood = (h: Shape): void => {
  for (let up = 0; up < 6; up += 1)
    for (let k = 0; k < 18 - (up % 2); k += 1) {
      const x = -1.9 + (k + 0.5 * (up % 2)) * 0.222,
        r = 0.1 + 0.018 * dice(k, up),
        off = 0.07 * (dice(up, k) - 0.5);
      tube(
        h,
        [x, -0.6 + off, 0.1 + up * 0.19],
        [x, 0.6 + off, 0.1 + up * 0.19],
        r,
        tint(BARK, 0.8 + 0.5 * dice(k, up + 7)),
        tint(CUT, 0.75 + 0.4 * dice(k + 3, up)),
        6,
      );
    }
};
/** Barrels and two boxes that wait for a boat. */
const barrels = (h: Shape): void => {
  for (const [x, y, z] of [
    [-0.75, -0.3, 0],
    [-0.1, -0.35, 0],
    [-0.45, 0.3, 0],
    [-0.42, -0.1, 0.84],
  ]) {
    tube(h, [x, y, z], [x, y, z + 0.82], 0.29, tint(HEWN, 0.8 + 0.4 * dice(x, y)), tint(HEWN, 1.1), 10);
    for (const up of [0.2, 0.6]) tube(h, [x, y, z + up], [x, y, z + up + 0.05], 0.302, SOOT, SOOT, 10);
  }
  box(h, [0.3, -0.5, 0], [1, 0.4, 0.62], CUT);
  box(h, [0.38, -0.3, 0.62], [0.92, 0.3, 1.05], tint(CUT, 0.8));
};
/** A heap one metre long, wide and high, with lumps. */
const coal = (h: Shape): void => {
  const n = 30,
    at = (i: number, j: number): Point => {
      const u = i / n - 0.5,
        v = j / n - 0.5,
        r = Math.min(1, Math.hypot(u, v) * 2),
        rim = 1 - 0.12 * dice(Math.round(Math.atan2(v, u) * 3), 4);
      return [
        u,
        v,
        Math.max(-0.06, (1 - r / rim) * (0.96 + 0.05 * (dice(i, j) - 0.5)) + 0.035 * (dice(i + 5, j) - 0.5)),
      ];
    };
  for (let i = 0; i < n; i += 1)
    for (let j = 0; j < n; j += 1) {
      const face = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      if (face.some(([, , z]) => z > 0)) quad(h, face, tint([0.036, 0.035, 0.037], 0.6 + 1.1 * dice(i, j + 11)));
    }
};
const barge = (h: Shape): void => {
  hull(h, BARGE, TAR, HOLD, OCHRE);
  floor(h, BARGE, 1.5 + RISE.barge, DECK);
  lifted(RISE.barge, bargeTop)(h);
};
const steamer = (h: Shape): void => {
  hull(h, STEAMER, WHITE, HOLD, GREEN);
  floor(h, STEAMER, 1.75 + RISE.steamer, DECK);
  lifted(RISE.steamer, steamerTop)(h);
};
const drawn = { barge, steamer, crane, cordwood, barrels, coal } as const;
export type Made = keyof typeof drawn;
export const shape = (name: Made): THREE.BufferGeometry => solid(drawn[name]);
