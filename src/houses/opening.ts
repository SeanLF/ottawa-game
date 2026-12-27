import { box, dim, flat, type Frame, pane, rect, type Sink, type Tone } from "./sink.ts";
import type { Storey } from "./shape.ts";

type Point = readonly [u: number, v: number];
/** A hole in a wall. `v1` is its highest point. */
export interface Hole {
  u0: number;
  u1: number;
  v0: number;
  v1: number;
  shape: Exclude<Storey["shape"], "none">;
}
const ARCH = 8;
/** How far the top of the opening rises above the point where its curve starts. */
const rise = ({ u0, u1, v0, v1, shape }: Hole) =>
  Math.min((v1 - v0) * 0.8, (u1 - u0) * { flat: 0, low: 0.16, round: 0.5, point: 0.75 }[shape]);
/** The top edge from left to right, `more` metres outside the opening. An ogee ends in a tip. */
export const crown = (hole: Hole, more = 0, ogee = 0): Point[] => {
  const { u0, u1, v1, shape } = hole,
    r = rise(hole),
    mid = (u0 + u1) / 2,
    half = (u1 - u0) / 2,
    spring = v1 - r;
  if (shape === "flat")
    return [
      [u0 - more, v1 + more],
      [u1 + more, v1 + more],
    ];
  return Array.from({ length: ARCH + 1 }, (_, k): Point => {
    const t = (k / ARCH) * 2 - 1;
    if (shape === "point")
      return [mid + t * (half + more), spring + (r + more) * Math.sqrt((4 - (1 + Math.abs(t)) ** 2) / 3)];
    const a = (t * Math.PI) / 2,
      wide = Math.sin(a),
      up = shape === "round" ? Math.cos(a) : 1 - wide * wide;
    return [
      mid + wide * (half + more),
      spring +
        (shape === "round" ? r + more : r) * up +
        (shape === "low" ? more : 0) +
        ogee * (1 - Math.abs(wide)) ** 2,
    ];
  });
};
/** The whole outline, counter-clockwise from the lower left corner, `less` metres inside the opening. */
export const outline = (hole: Hole, less = 0): Point[] => {
  const top = crown(hole, -less),
    { u0, u1, v0 } = hole;
  return [[u0 + less, v0 + less], [u1 - less, v0 + less], ...top.reverse()];
};
export const topAt = (hole: Hole, u: number): number => {
  const line = crown(hole);
  for (let k = 1; k < line.length; k += 1)
    if (u <= line[k][0]) {
      const [a, b] = [line[k - 1], line[k]];
      return a[1] + (b[1] - a[1]) * ((u - a[0]) / (b[0] - a[0] || 1));
    }
  return line[line.length - 1][1];
};
/** The wall between c0 and c1, b0 and b1, around the holes that stand in it from left to right. */
export const pierced = (
  s: Sink,
  f: Frame,
  [c0, c1, b0, b1]: readonly [number, number, number, number],
  holes: readonly Hole[],
  tone: Tone,
  d = 0,
) => {
  let from = c0;
  for (const h of holes) {
    rect(s, f, from, h.u0, b0, b1, d, tone);
    rect(s, f, h.u0, h.u1, b0, h.v0, d, tone);
    const top = crown(h);
    for (let k = 1; k < top.length; k += 1) {
      const [a, b] = [top[k - 1], top[k]];
      if (b1 - Math.min(a[1], b[1]) > 1e-3)
        flat(
          s,
          f,
          [
            [a[0], a[1], d],
            [b[0], b[1], d],
            [b[0], b1, d],
            [a[0], b1, d],
          ],
          tone,
        );
    }
    from = h.u1;
  }
  rect(s, f, from, c1, b0, b1, d, tone);
};
/** The sides of the hole: how deep the window sits in the wall. */
export const reveal = (s: Sink, f: Frame, hole: Hole, deep: number, tone: Tone, d = 0) => {
  const line = outline(hole);
  line.forEach((a, k) => {
    const b = line[(k + 1) % line.length];
    flat(
      s,
      f,
      [
        [a[0], a[1], d],
        [b[0], b[1], d],
        [b[0], b[1], d - deep],
        [a[0], a[1], d - deep],
      ],
      dim(tone, k === 0 ? 0.95 : k === 1 || k === line.length - 1 ? 0.8 : 0.6),
    );
  });
};
const FRAME = 0.07,
  BAR = 0.022;
/** Frame, bars and glass. */
export const window = (
  s: Sink,
  f: Frame,
  hole: Hole,
  deep: number,
  [across, up]: readonly [number, number],
  tone: Tone,
  seed: number,
  d = 0,
) => {
  const outer = outline(hole),
    inner = outline(hole, FRAME),
    z = d - deep + 0.05,
    { u0, u1, v0, v1 } = hole,
    spring = v1 - rise(hole);
  outer.forEach((a, k) => {
    const n = (k + 1) % outer.length,
      b = outer[n],
      p = inner[n],
      q = inner[k];
    flat(
      s,
      f,
      [
        [a[0], a[1], z],
        [b[0], b[1], z],
        [p[0], p[1], z],
        [q[0], q[1], z],
      ],
      tone,
    );
  });
  for (let k = 1; k < across; k += 1) {
    const u = u0 + ((u1 - u0) * k) / across;
    rect(s, f, u - BAR, u + BAR, v0 + FRAME, topAt(hole, u) - FRAME, z - 0.01, tone);
  }
  for (let k = 1; k < up; k += 1) {
    const v = v0 + ((up === 2 && hole.shape !== "flat" ? spring + rise(hole) * 0.5 : v1) - v0) * (k / up);
    rect(s, f, u0 + FRAME, u1 - FRAME, v - (up === 2 ? 0.035 : BAR), v + (up === 2 ? 0.035 : BAR), z - 0.005, tone);
  }
  pane(s, f, outline(hole, FRAME * 0.5), d - deep, -1, seed, v0);
};
/** A raised band that follows the top of the opening, from `near` to `far` metres outside it. */
export const hood = (
  s: Sink,
  f: Frame,
  hole: Hole,
  near: number,
  far: number,
  out: number,
  ogee: number,
  tone: Tone,
  d = 0,
) => {
  const a = crown(hole, near, ogee * 0.75),
    b = crown(hole, far, ogee);
  for (let k = 1; k < a.length; k += 1) {
    flat(
      s,
      f,
      [
        [a[k - 1][0], a[k - 1][1], d + out],
        [a[k][0], a[k][1], d + out],
        [b[k][0], b[k][1], d + out],
        [b[k - 1][0], b[k - 1][1], d + out],
      ],
      tone,
    );
    flat(
      s,
      f,
      [
        [b[k - 1][0], b[k - 1][1], d + out],
        [b[k][0], b[k][1], d + out],
        [b[k][0], b[k][1], d],
        [b[k - 1][0], b[k - 1][1], d],
      ],
      tone,
    );
    flat(
      s,
      f,
      [
        [a[k - 1][0], a[k - 1][1], d],
        [a[k][0], a[k][1], d],
        [a[k][0], a[k][1], d + out],
        [a[k - 1][0], a[k - 1][1], d + out],
      ],
      dim(tone, 0.55),
    );
  }
  const foot = hole.v1 - rise(hole);
  for (const [from, to] of [
    [b[0][0] - 0.03, a[0][0] + 0.03],
    [a[a.length - 1][0] - 0.03, b[b.length - 1][0] + 0.03],
  ])
    box(s, f, from, to, foot - 0.14, foot + 0.02, d, d + out + 0.03, tone);
};
