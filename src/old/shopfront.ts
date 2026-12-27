import { type Hole, reveal } from "../houses/opening.ts";
import { box, dim, dyed, flat, type Frame, pane, rect, type Sink, type Tone } from "../houses/sink.ts";

/** Where a shop front stands: from u0 to u1 along the wall, its foot, the top of its glass, and what is behind it. `fine` is seen from near. */
export interface Front {
  u0: number;
  u1: number;
  foot: number;
  high: number;
  room: number;
  seed: number;
  fine: boolean;
  door: "none" | "left" | "middle" | "right";
}
const DEEP = 0.22,
  BASE = 0.62,
  PANE = 0.8,
  LEAF = 0.95,
  INTO = 0.72,
  MOUTH = 1.75,
  SIDE = 1.35,
  SMALL = 0.64,
  POST = 0.028,
  STEP = 0.1,
  WIDE = 4.1,
  LEAST = 0.3;
/** The same wall turned: a frame whose way along runs from (u, d) of another frame towards (u + eu, d + ed). */
const turned = (f: Frame, u: number, d: number, eu: number, ed: number): Frame => {
  const l = Math.hypot(eu, ed),
    a = eu / l,
    b = ed / l;
  return {
    ...f,
    ax: f.ax + f.dx * u + f.dy * d,
    ay: f.ay + f.dy * u - f.dx * d,
    dx: f.dx * a + f.dy * b,
    dy: f.dy * a - f.dx * b,
  };
};
/** Glass on a panelled base: panes about 80 cm wide between slim posts, and over them a row of small ones. `at` is how deep its glass sits, `out` how far its base stands out. */
const glazed = (
  s: Sink,
  f: Frame,
  a: number,
  b: number,
  at: number,
  out: number,
  own: Tone,
  { foot: g, high, room, seed, fine }: Front,
  along = 0,
): void => {
  if (b - a < LEAST) return;
  const n = Math.max(1, Math.round((b - a) / PANE)),
    one = (b - a) / n,
    z = at + 0.04,
    low = g + BASE,
    bar = high - SMALL;
  box(s, f, a, b, g, low, at, out, own);
  box(s, f, a, b, low, low + 0.05, at, out + 0.05, dim(own, 1.25));
  pane(
    s,
    f,
    [
      [a, low + 0.05],
      [b, low + 0.05],
      [b, high],
      [a, high],
    ],
    at,
    room,
    seed,
    g,
    along,
  );
  for (let k = 0; k <= n; k += 1) {
    const u = a + one * k,
      u0 = Math.max(a, u - POST),
      u1 = Math.min(b, u + POST);
    if (fine) box(s, f, u0, u1, low + 0.05, high, at, z + 0.02, own);
    else rect(s, f, u0, u1, low + 0.05, high, z, own);
  }
  if (fine) box(s, f, a, b, bar - 0.035, bar + 0.035, at, z + 0.03, own);
  else rect(s, f, a, b, bar - 0.03, bar + 0.03, z, own);
  rect(s, f, a, b, high - 0.06, high, z + 0.005, own);
  if (!fine) return;
  for (let k = 0; k < n; k += 1) {
    const u0 = a + one * k,
      u1 = u0 + one,
      edge = Math.min(0.1, one * 0.16);
    rect(s, f, (u0 + u1) / 2 - 0.011, (u0 + u1) / 2 + 0.011, bar + 0.035, high - 0.06, z, own);
    rect(s, f, u0 + edge, u1 - edge, g + 0.14, low - 0.09, out + 0.004, dim(own, 0.55));
    box(s, f, u0 + edge + 0.05, u1 - edge - 0.05, g + 0.19, low - 0.14, out, out + 0.018, dim(own, 1.1));
  }
};
/** A door with glass over its panel, and a light over the door. */
const doorway = (
  s: Sink,
  f: Frame,
  a: number,
  b: number,
  at: number,
  own: Tone,
  { foot, high, room, seed, fine }: Front,
  along = 0,
): void => {
  const g = foot + STEP,
    z = at + 0.05,
    top = Math.min(high - 0.2, g + 2.12),
    mid = g + 0.92,
    leaf = dim(own, 0.8);
  pane(
    s,
    f,
    [
      [a, mid],
      [b, mid],
      [b, high],
      [a, high],
    ],
    at,
    room,
    seed,
    foot,
    along,
  );
  rect(s, f, a, b, foot, mid, z, leaf);
  for (const [u0, u1, v0, v1] of [
    [a, a + 0.13, mid, top],
    [b - 0.13, b, mid, top],
    [a, b, top - 0.13, top + 0.07],
    [a, b, high - 0.06, high],
  ])
    rect(s, f, u0, u1, v0, v1, z, leaf);
  if (!fine) return;
  rect(s, f, a + 0.16, b - 0.16, g + 0.2, mid - 0.14, z + 0.004, dim(leaf, 0.55));
  box(s, f, a + 0.21, b - 0.21, g + 0.25, mid - 0.19, z, z + 0.018, dim(leaf, 1.1));
  rect(s, f, (a + b) / 2 - 0.01, (a + b) / 2 + 0.01, mid, top - 0.13, z - 0.01, leaf);
  box(s, f, b - 0.1, b - 0.05, g + 0.96, g + 1.02, z, z + 0.07, dyed("#a88a4a", "metal"));
};
/** A front as carpenters built it: two windows and a door set back between them, or in a narrow house one window and the door beside it. What is cut out of the wall behind is noted in `cuts`. */
export const shopfront = (s: Sink, f: Frame, own: Tone, front: Front): void => {
  const { u0, u1, foot: g, high, fine, door } = front,
    wide = u1 - u0,
    middle = door !== "none" && wide >= WIDE,
    mouth = Math.min(wide, middle ? MOUTH : SIDE),
    hole: Hole = { u0, u1, v0: g - 0.02, v1: high, shape: "flat" };
  if (fine) reveal(s, f, hole, DEEP, own);
  if (door === "none") {
    glazed(s, f, u0, u1, -DEEP, -0.03, own, front);
    return;
  }
  const m0 = middle ? (u0 + u1 - mouth) / 2 : door === "left" ? u0 : u1 - mouth,
    m1 = m0 + mouth;
  glazed(s, f, u0, m0, -DEEP, -0.03, own, front);
  glazed(s, f, m1, u1, -DEEP, -0.03, own, front);
  const d0 = middle ? (m0 + m1 - LEAF) / 2 : door === "left" ? m0 : m1 - LEAF,
    d1 = Math.min(m1, d0 + LEAF);
  if (!fine) {
    rect(s, f, m0, m1, g, g + BASE, -DEEP + 0.03, own);
    if (d0 > m0) glazed(s, f, m0, d0, -DEEP, -0.03, own, front);
    if (m1 > d1) glazed(s, f, d1, m1, -DEEP, -0.03, own, front);
    doorway(s, f, d0, d1, -DEEP + 0.02, own, front);
    return;
  }
  const back = -DEEP - INTO,
    board = dyed("#6f6250", "boards");
  s.cuts.push({ u0: m0, u1: m1, v0: g - 0.02, v1: high, shape: "flat" });
  flat(
    s,
    f,
    [
      [m0, g + STEP, 0.02],
      [m1, g + STEP, 0.02],
      [m1, g + STEP, back],
      [m0, g + STEP, back],
    ],
    board,
  );
  rect(s, f, m0, m1, g - 0.1, g + STEP, 0.02, dim(board, 0.75));
  flat(
    s,
    f,
    [
      [m0, high, back],
      [m1, high, back],
      [m1, high, -DEEP],
      [m0, high, -DEEP],
    ],
    dim(own, 0.8),
  );
  for (const [a, b, from, to] of [
    [m0, d0, -DEEP, back],
    [d1, m1, back, -DEEP],
  ]) {
    const long = Math.hypot(b - a, to - from),
      side = turned(f, a, from, b - a, to - from);
    if (b - a < 0.02) rect(s, side, 0, long, g, high, 0, own);
    else glazed(s, side, 0, long, 0, 0.02, own, front, a);
  }
  doorway(s, f, d0, d1, back, own, front);
};
/** The wooden pillar at an end of a front, with its foot and its head. */
export const pillar = (s: Sink, f: Frame, a: number, b: number, g: number, high: number, own: Tone): void => {
  box(s, f, a, b, g, high + 0.02, 0, 0.06, own);
  box(s, f, a - 0.02, b + 0.02, g, g + 0.34, 0, 0.1, dim(own, 0.85));
  box(s, f, a - 0.02, b + 0.02, high - 0.16, high + 0.02, 0, 0.1, dim(own, 1.15));
  if (b - a > 0.16) rect(s, f, a + 0.055, b - 0.055, g + 0.46, high - 0.26, 0.064, dim(own, 0.68));
};
