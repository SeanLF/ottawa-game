import { chance } from "./rules.ts";
import type { Spot, Tube } from "./tubes.ts";

/** One shop: where its name is in the picture of all words, how long that name is for its height, and its symbol. */
export interface Shop {
  says: number;
  ratio: number;
  mark: number;
}
/** What hangs large, and where: on so many of the places at a busy street, and of those elsewhere. */
export interface Large {
  shops: readonly Shop[];
  busy: (mx: number, my: number, nx: number, ny: number) => boolean;
  dense: number;
  thin: number;
}
const HEADS = 5.2,
  OVER = 6,
  TALLEST = 26,
  WIDEST = 3.4,
  LEAST = 1.1;
/** So much of the street before a large sign is free of houses. */
export const CLEAR = 9;
/** A tall sign, from top to bottom: the symbol, then the name as wide as the symbol. All as shares of its width, but the three gaps. */
const LAID = { gap: 0.3, mark: 0.95, word: 0.95 } as const;
/** The first wall of the same block that a level line from x, y meets within so many metres: which one, how far, and whether it faces the line squarely with its front. */
export const across = (
  walls: ArrayLike<number>,
  x: number,
  y: number,
  nx: number,
  ny: number,
  most: number,
): { wall: number; far: number; faces: boolean } | null => {
  let wall = -1,
    far = most,
    faces = false;
  for (let k = 0; k + 7 < walls.length; k += 8) {
    const ex = walls[k + 2] - walls[k],
      ey = walls[k + 3] - walls[k + 1],
      cross = nx * ey - ny * ex;
    if (walls[k + 4] > HEADS || walls[k + 5] < HEADS || Math.abs(cross) < 1e-6) continue;
    const qx = walls[k] - x,
      qy = walls[k + 1] - y,
      t = (qx * ey - qy * ex) / cross,
      u = (qx * ny - qy * nx) / cross;
    if (t > 0 && t < far && u >= 0 && u <= 1) {
      wall = k;
      far = t;
      faces = cross < -0.9 * Math.hypot(ex, ey);
    }
  }
  return wall < 0 ? null : { wall, far, faces };
};
/** One large sign on a stretch of wall: a screen that leans out over the street, or a tall sign across the pavement that may stand higher than the roof. */
export const largeOn = (
  on: (s: number, z: number, off: number) => Spot,
  [ux, uy]: readonly number[],
  [nx, ny]: readonly number[],
  to: number,
  left: number,
  room: number,
  lot: number,
  shops: readonly Shop[],
  hues: number,
): Tube | null => {
  const luck = (k: number) => chance(lot, k + 30),
    hue = Math.floor(luck(1) * hues),
    shop = (k: number) => shops[Math.floor(luck(k) * shops.length)];
  if (to > 13 && room > 8.5 && luck(2) < 0.32) {
    const wide = Math.min(room * 0.88, 8 + 8 * luck(3)),
      tall = Math.min(to - 7, wide * (0.6 + 0.7 * luck(4)), 18),
      out = tall * 0.14,
      { says, mark } = shop(5);
    if (tall > 4.5)
      return {
        at: on(left + (room - wide) / 2, HEADS + 1 + (to - 7 - tall) * luck(6) * 0.5, 0.9),
        wide: [ux * wide, uy * wide, 0],
        tall: [nx * out, ny * out, tall],
        hue,
        kind: "screen",
        says,
        own: lot,
        mark,
      };
  }
  const foot = HEADS + 1.2 * luck(7),
    most = Math.min(TALLEST, to + Math.min(OVER, to * 0.45) - foot),
    wideOf = ({ ratio }: Shop) =>
      Math.min(WIDEST, 2 + 1.4 * luck(8), (most - 3 * LAID.gap) / (LAID.mark + LAID.word * ratio)),
    best = [9, 10, 11].map(shop).reduce((a, b) => (wideOf(b) > wideOf(a) ? b : a)),
    wide = wideOf(best);
  if (wide < LEAST) return null;
  const tall = 3 * LAID.gap + wide * (LAID.mark + LAID.word * best.ratio);
  return {
    at: on(left + room * (0.2 + 0.6 * luck(12)), foot + (most - tall) * 0.5 * luck(13), 0.35),
    wide: [nx * wide, ny * wide, 0],
    tall: [0, 0, tall],
    hue,
    kind: "tall",
    says: best.says,
    own: lot,
    mark: best.mark,
  };
};

type Quad = (p: readonly number[], w: readonly number[], h: readonly number[], look: number[][], lit: number[]) => void;
/** Where a word or a symbol is in the picture of all words: left, top, width and height as shares of it. */
export type Cut = readonly number[];
const THICK = 0.17,
  PROUD = 0.03,
  RIM = 0.08,
  DEEP = 0.5,
  times = (a: readonly number[], k: number): number[] => a.map((v) => v * k),
  plus = (...all: (readonly number[])[]): number[] => [0, 1, 2].map((c) => all.reduce((n, a) => n + a[c], 0));
const plain = (rim = 0): number[][] => [
  [0, 0, 0, rim],
  [0, 0, 0, rim],
  [0, 0, 0, rim],
  [0, 0, 0, rim],
];
const level = ([x, y, w, h]: Cut): number[][] => [
    [x, y + h, 0, 0],
    [x + w, y + h, 0, 0],
    [x + w, y, 0, 0],
    [x, y, 0, 0],
  ],
  upright = ([x, y, w, h]: Cut): number[][] => [
    [x + w, y + h, 0, 0],
    [x + w, y, 0, 0],
    [x, y, 0, 0],
    [x, y + h, 0, 0],
  ],
  turned = (c: number[][]): number[][] => [c[1], c[0], c[3], c[2]];
/** A tall sign with a body: two faces, a lit edge towards the street, and the underside that people on the pavement see. Some are boxes of light with dark letters. */
export const tallSign = (quad: Quad, { at, wide, tall, hue, own }: Tube, word: Cut, ratio: number, mark: Cut): void => {
  const broad = Math.hypot(wide[0], wide[1]),
    high = tall[2],
    u = times(wide, 1 / broad),
    a = [-u[1], u[0], 0],
    full = (own * 7) % 1 < 0.34 ? 1 : 0,
    lit = [hue, 2, own, full],
    up = (z: number) => [0, 0, z],
    size = broad * 0.84,
    long = broad * LAID.word * ratio * 0.97,
    thick = long / ratio;
  for (const s of [-1, 1]) {
    const face = plus(at, times(a, s * THICK)),
      put = (off: number, z: number, w: number, h: number, look: number[][], more = 1) => {
        quad(plus(face, times(a, s * PROUD * more), times(u, off), up(z)), times(u, w), up(h), look, lit);
      },
      seen = (c: number[][]) => (s > 0 ? turned(c) : c);
    put(0, 0, broad, high, plain(), 0);
    put((broad - size) / 2, high - LAID.gap - size, size, size, seen(level(mark)));
    put((broad - thick) / 2, LAID.gap, thick, long, seen(upright(word)));
    for (const e of [0, broad - RIM]) put(e, 0, RIM, high, plain(1));
    for (const e of [0, high - RIM]) put(0, e, broad, RIM, plain(1));
  }
  quad(plus(at, wide, times(a, -THICK)), times(a, 2 * THICK), tall, plain(0.4), lit);
  quad(plus(at, times(a, -THICK)), wide, times(a, 2 * THICK), plain(0.3), lit);
};
/** A screen in a deep frame that leans over the street: its picture is made in the shader, its name runs along the foot, or down one side when it is written upright. */
export const screenSign = (
  quad: Quad,
  { at, wide, tall, hue, own, mark = 0 }: Tube,
  word: Cut,
  ratio: number,
  stacked: boolean,
): void => {
  const broad = Math.hypot(wide[0], wide[1]),
    u = times(wide, 1 / broad),
    n = [u[1], -u[0], 0],
    high = Math.hypot(...tall),
    v = times(tall, 1 / high),
    back = times(n, -DEEP),
    fore = plus(at, times(n, PROUD * 1.5)),
    least = Math.min(broad, high),
    px = broad / least / 2,
    py = high / least / 2,
    lit = [hue, 2, own, 0];
  quad(
    at,
    wide,
    tall,
    [
      [-px, -py, 0, 0],
      [px, -py, 1, 0],
      [px, py, 1, 1],
      [-px, py, 0, 1],
    ],
    [hue, 1, own, 1 + mark],
  );
  for (const [p, w, h, rim] of [
    [plus(at, back), times(back, -1), tall, 0.12],
    [plus(at, wide, back), times(back, -1), tall, 0.12],
    [plus(at, back), wide, times(back, -1), 0.3],
    [plus(at, back, tall), wide, times(back, -1), 0.05],
  ] as const)
    quad(p, w, h, plain(rim), lit);
  for (const [a, b, w, h] of [
    [0, 0, broad, 0.14],
    [0, high - 0.14, broad, 0.14],
    [0, 0, 0.14, high],
    [broad - 0.14, 0, 0.14, high],
  ])
    quad(plus(fore, times(u, a), times(v, b)), times(u, w), times(v, h), plain(1), lit);
  const long = stacked ? Math.min(high * 0.84, broad * 0.2 * ratio) : Math.min(broad * 0.88, high * 0.24 * ratio),
    thick = long / ratio,
    spot = stacked
      ? plus(times(u, broad * 0.97 - thick), times(v, (high - long) / 2))
      : plus(times(u, (broad - long) / 2), times(v, high * 0.05));
  if (stacked) quad(plus(fore, spot), times(u, thick), times(v, long), upright(word), lit);
  else quad(plus(fore, spot), times(u, long), times(v, thick), level(word), lit);
};
