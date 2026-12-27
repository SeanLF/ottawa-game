import type { Stuff } from "./fittings.ts";
import type { Tools } from "./joinery.ts";
import type { Side } from "./mason.ts";
import type { Point } from "./plan.ts";
import type { Spot, Tint } from "./shell.ts";

type Range = [number, number];
const GREY = (v: number): Tint => [v, v, v],
  about = (mid: number, half: number): Range => [mid - half, mid + half],
  tone = (t: Tint, k: number): Tint => [t[0] * k, t[1] * k, t[2] * k],
  of = <T>(all: readonly T[], k: number): T => all[((k % all.length) + all.length) % all.length],
  spin = (k: number): number => {
    const s = Math.sin(k * 127.1) * 43758.5453;
    return s - Math.floor(s);
  };
const FLAT: [number, number][] = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ],
  WARM: Tint = [1.15, 0.86, 0.46],
  WHITE: Tint = [0.78, 0.76, 0.7],
  DARK: Tint = [0.03, 0.03, 0.032],
  FIR: Tint = [0.03, 0.11, 0.045],
  RED: Tint = [0.5, 0.03, 0.03],
  GOLD: Tint = [0.66, 0.42, 0.08],
  CAKE: Tint = [0.4, 0.17, 0.055],
  RUBBER: Tint = [0.02, 0.02, 0.022];
/** Plain colours of teams that never were, the ground first and then the stripe. */
const TEAMS: [Tint, Tint][] = [
  [[0.5, 0.03, 0.04], WHITE],
  [[0.04, 0.1, 0.32], WHITE],
  [WHITE, [0.05, 0.22, 0.12]],
  [[0.04, 0.17, 0.1], GOLD],
  [
    [0.05, 0.05, 0.055],
    [0.62, 0.32, 0.03],
  ],
  [
    [0.62, 0.38, 0.03],
    [0.05, 0.08, 0.2],
  ],
];
/** A table: from where to where it stands before its middle, how high it is, and where the wall of boards behind the seller stands. */
const NEAR = 0.2,
  FRONT = 0.96,
  TOP = 0.76,
  WALL = -0.98,
  HEAD = 1.95;

const flat = ({ kit, spot, z }: Tools, left: Range, ahead: Range, up: number, tint: Tint): void => {
  const at = (l: number, a: number): Spot => [...spot(l, a), z + up];
  kit.paint.quad(
    [at(left[0], ahead[1]), at(left[1], ahead[1]), at(left[1], ahead[0]), at(left[0], ahead[0])],
    FLAT,
    tint,
  );
};
/** A flat piece that stands and looks to the front: its corners as metres to the left and up. */
const upright = (
  { kit, spot, z }: Tools,
  ahead: number,
  corners: readonly [Point, Point, Point, Point],
  tint: Tint,
  stuff: Stuff = "paint",
): void => {
  kit[stuff].quad(corners.map(([l, up]): Spot => [...spot(l, ahead), z + up]) as [Spot, Spot, Spot, Spot], FLAT, tint);
};
const pane = (k: Tools, ahead: number, left: Range, up: Range, tint: Tint): void =>
  upright(
    k,
    ahead,
    [
      [left[0], up[0]],
      [left[1], up[0]],
      [left[1], up[1]],
      [left[0], up[1]],
    ],
    tint,
  );
const round = (
  { kit, spot, z }: Tools,
  left: number,
  ahead: number,
  up: number,
  section: readonly Side[],
  tint: Tint,
  n = 8,
  stuff: Stuff = "paint",
): void => {
  kit[stuff].turned(spot(left, ahead), z + up, section, tint, n);
};
const bulb = (k: Tools, left: number, ahead: number, up: number, r: number, tint: Tint = WARM): void => {
  round(
    k,
    left,
    ahead,
    up - r,
    [
      [0.001, 0],
      [r, r],
      [0.001, r * 2],
    ],
    tint,
    4,
    "glow",
  );
};
/** A long table under a cloth to the floor, and a low wall of boards behind whoever sells there. */
const table = (k: Tools, cloth: Tint, wall = true): number => {
  const { put, half } = k,
    end = half - 0.18,
    folds = Math.round((end * 2) / 0.22),
    each = (end * 2) / folds;
  put("paint", [NEAR, FRONT], [-end, end], [TOP - 0.03, TOP], cloth);
  for (let n = 0; n < folds; n += 1)
    put(
      "paint",
      [FRONT - 0.03, FRONT - (n % 2 ? 0.012 : 0)],
      [-end + each * n, -end + each * (n + 1)],
      [0.03, TOP - 0.004],
      tone(cloth, n % 2 ? 0.82 : 0.96),
    );
  for (const e of [-1, 1])
    put("paint", [NEAR + 0.02, FRONT - 0.02], about(e * (end - 0.01), 0.01), [0.03, TOP - 0.004], tone(cloth, 0.8));
  if (!wall) return end;
  put("wood", [WALL, WALL + 0.04], [-end, end], [0, HEAD], GREY(0.95));
  for (const s of [-end, end]) put("wood", about(WALL + 0.05, 0.05), about(s, 0.04), [0, HEAD + 0.06], GREY(0.75));
  put("wood", about(WALL + 0.05, 0.05), [-end, end], [HEAD, HEAD + 0.06], GREY(0.75));
  return end;
};
/** A hockey sweater that hangs with its front to him: a yoke, two sleeves and three stripes, no number and no crest. */
const sweater = (
  k: Tools,
  left: number,
  ahead: number,
  up: number,
  size: number,
  [ground, stripe]: [Tint, Tint],
): void => {
  const at = (l: number, h: number): Point => [left + l * size, up + h * size];
  upright(k, ahead, [at(-0.29, 0), at(0.29, 0), at(0.27, 0.74), at(-0.27, 0.74)], ground);
  for (const e of [-1, 1]) {
    const arm = (a: number, b: number): [Point, Point, Point, Point] => {
      const p = (s: number, w: number): Point =>
        at(e * (0.24 + s * 0.3 + w * 0.13), 0.7 - s * 0.52 + w * 0.05 - (1 - w) * 0.17);
      return [p(a, 0), p(a, 1), p(b, 1), p(b, 0)];
    };
    upright(k, ahead - 0.004, arm(0, 1), tone(ground, 0.88));
    upright(k, ahead + 0.002, arm(0.62, 0.78), stripe);
  }
  for (const [a, b] of [
    [0.08, 0.13],
    [0.16, 0.24],
    [0.27, 0.32],
  ])
    pane(k, ahead + 0.004, [left - 0.286 * size, left + 0.286 * size], [up + a * size, up + b * size], stripe);
  upright(k, ahead + 0.004, [at(-0.12, 0.74), at(0, 0.6), at(0, 0.66), at(-0.07, 0.75)], stripe);
  upright(k, ahead + 0.004, [at(0, 0.6), at(0.12, 0.74), at(0.07, 0.75), at(0, 0.66)], stripe);
};
/** One card: a pale edge, a picture in the colours of a team, and who is on it as a small dark shape. */
const card = (k: Tools, ahead: number, left: number, up: number, wide: number, n: number): void => {
  const high = wide * 1.4,
    [ground, stripe] = of(TEAMS, n),
    w = wide / 2;
  pane(k, ahead, [left - w, left + w], [up, up + high], WHITE);
  pane(k, ahead + 0.003, [left - w * 0.84, left + w * 0.84], [up + high * 0.2, up + high * 0.94], tone(stripe, 0.8));
  upright(
    k,
    ahead + 0.005,
    [
      [left - w * 0.6, up + high * 0.2],
      [left + w * 0.6, up + high * 0.2],
      [left + w * 0.34, up + high * 0.64],
      [left - w * 0.34, up + high * 0.64],
    ],
    ground,
  );
  pane(k, ahead + 0.005, [left - w * 0.2, left + w * 0.2], [up + high * 0.66, up + high * 0.84], [0.45, 0.28, 0.2]);
};
const shelf = (k: Tools, end: number, up: number): void => {
  k.put("wood", [WALL + 0.04, WALL + 0.26], [-end + 0.05, end - 0.05], [up - 0.03, up], GREY(1.15));
};
const pine = (k: Tools, left: number, ahead: number, up: number, high: number, n = 7): void => {
  for (let j = 0; j < 3; j += 1)
    round(
      k,
      left,
      ahead,
      up + high * (0.1 + j * 0.25),
      [
        [high * (0.3 - j * 0.075), 0],
        [0.004, high * 0.4],
      ],
      tone(FIR, 0.9 + j * 0.3),
      n,
    );
};
/** A ring of twigs with a bow, that hangs with its front to him. */
const wreath = (k: Tools, left: number, ahead: number, up: number, r: number): void => {
  const n = 16,
    ring = (out: number, on: number): Spot[] =>
      Array.from({ length: n * 2 }, (_, q): Spot => {
        const a = (Math.PI * q) / n,
          far = r * (out + (q % 2 ? 0.07 : 0));
        return [...k.spot(left + Math.cos(a) * far, ahead + on), k.z + up + Math.sin(a) * far];
      });
  k.kit.paint.sheet(
    [ring(0.62, 0), ring(0.8, 0.07), ring(1, 0)],
    (j, q) => tone(FIR, (j === 1 ? 1.7 : 0.8) + (q % 2) * 0.5),
    undefined,
    true,
  );
  for (let j = 0; j < 7; j += 1) {
    const a = j * 0.9 + 0.4;
    round(
      k,
      left + Math.cos(a) * r * 0.81,
      ahead + 0.075,
      up + Math.sin(a) * r * 0.81 - 0.02,
      [
        [0.001, 0],
        [0.022, 0.02],
        [0.001, 0.042],
      ],
      RED,
      4,
    );
  }
  for (const e of [-1, 1]) {
    const p = (l: number, h: number): Point => [left + e * l * r, up - r * 0.8 + h * r];
    upright(k, ahead + 0.09, [p(0, -0.04), p(0.34, -0.2), p(0.34, 0.2), p(0, 0.04)], RED);
    upright(k, ahead + 0.085, [p(0.02, 0), p(0.2, -0.62), p(0.06, -0.6), p(-0.04, 0)], tone(RED, 0.8));
  }
};

/** The tables of a fair in the pavilion, the steel feet of its arches, and what hangs there in December. */
export const FAIR: Record<string, (k: Tools) => void> = {
  /** Boxes of cards in rows, open binders, a stand with the good ones, and sweaters on the wall. */
  fair_cards: (k) => {
    const end = table(k, [0.05, 0.09, 0.16]),
      { put } = k,
      n = Math.round(k.t.at[0] * 7 + k.t.at[1] * 3);
    for (const [b, left] of [-0.72, 0, 0.72].entries()) {
      put("paint", [0.24, 0.56], about(left, 0.3), [TOP, TOP + 0.09], WHITE);
      for (let j = 0; j < 9; j += 1)
        pane(
          k,
          0.27 + j * 0.032,
          about(left - 0.14, 0.12),
          [TOP + 0.05, TOP + 0.13 + spin(n + b * 9 + j) * 0.012],
          tone(of(TEAMS, n + b + j)[j % 2], 1.1),
        );
      for (let j = 0; j < 9; j += 1)
        pane(
          k,
          0.27 + j * 0.032,
          about(left + 0.14, 0.12),
          [TOP + 0.05, TOP + 0.13 + spin(n + b * 5 + j) * 0.012],
          j % 4 ? WHITE : tone(of(TEAMS, n + j)[0], 1.3),
        );
      flat(k, about(left, 0.27), [0.61, 0.91], TOP + 0.012, DARK);
      for (let i = 0; i < 6; i += 1)
        for (let j = 0; j < 2; j += 1) {
          const l = left - 0.225 + i * 0.09,
            a = 0.63 + j * 0.135;
          flat(k, [l - 0.036, l + 0.036], [a, a + 0.115], TOP + 0.016, WHITE);
          flat(k, [l - 0.03, l + 0.03], [a + 0.02, a + 0.106], TOP + 0.019, of(TEAMS, n + b + i * 2 + j)[0]);
        }
    }
    for (const [j, up] of [0.98, 1.2].entries()) {
      shelf(k, end, up);
      for (let i = 0; i < 9; i += 1) card(k, WALL + 0.12 + j * 0.02, (i - 4) * 0.23, up, 0.13, n + i * 5 + j);
    }
    for (let i = 0; i < 3; i += 1) sweater(k, (i - 1) * 0.72, WALL + 0.07, 1.44, 0.6, of(TEAMS, n + i));
  },
  /** Hockey sweaters: three on the wall, a rail full of them, and wool hats on the table. */
  fair_sweaters: (k) => {
    const end = table(k, [0.24, 0.045, 0.04]),
      n = Math.round(k.t.at[0] * 3 + k.t.at[1]);
    for (let i = 0; i < 3; i += 1) sweater(k, (i - 1) * 0.74, WALL + 0.07, 1.12, 0.92, of(TEAMS, n + i));
    for (const e of [-1, 1])
      k.put("metal", about(0.42, 0.02), about(e * (end - 0.1), 0.02), [TOP, TOP + 0.86], GREY(0.8));
    k.put("metal", about(0.42, 0.015), [-end + 0.1, end - 0.1], [TOP + 0.84, TOP + 0.87], GREY(0.8));
    for (let i = 0; i < 12; i += 1) {
      const l = (i - 5.5) * 0.15,
        [ground, stripe] = of(TEAMS, n + i * 5);
      k.put("paint", about(0.42, 0.25), about(l, 0.035), [TOP + 0.12, TOP + 0.8], ground);
      k.put("paint", about(0.42, 0.254), about(l, 0.038), [TOP + 0.24, TOP + 0.33], stripe);
    }
    for (let i = 0; i < 6; i += 1) {
      const [ground, stripe] = of(TEAMS, n + i * 3 + 1);
      round(
        k,
        (i - 2.5) * 0.34,
        0.82,
        TOP,
        [
          [0.09, 0],
          [0.095, 0.05],
          [0.07, 0.12],
          [0.001, 0.15],
        ],
        ground,
        9,
      );
      round(
        k,
        (i - 2.5) * 0.34,
        0.82,
        TOP + 0.14,
        [
          [0.001, 0],
          [0.032, 0.03],
          [0.001, 0.06],
        ],
        stripe,
        6,
      );
    }
  },
  /** Sticks in two barrels and along the wall, and pucks in piles. */
  fair_sticks: (k) => {
    const end = table(k, [0.17, 0.17, 0.165]),
      { kit, spot, z } = k;
    const stick = (left: number, ahead: number, foot: number, lean: number, back: number, wood: Tint): void => {
      const a: Spot = [...spot(left, ahead), z + foot],
        b: Spot = [...spot(left + lean, ahead + back), z + foot + 1.32];
      kit.paint.quad(
        [a, [...spot(left + 0.035, ahead), z + foot], [...spot(left + lean + 0.035, ahead + back), z + foot + 1.32], b],
        FLAT,
        wood,
      );
      kit.paint.quad(
        [
          [...spot(left, ahead + 0.02), z + foot],
          [...spot(left, ahead - 0.02), z + foot],
          [...spot(left + lean, ahead + back - 0.02), z + foot + 1.32],
          [...spot(left + lean, ahead + back + 0.02), z + foot + 1.32],
        ],
        FLAT,
        tone(wood, 0.8),
      );
      upright(
        k,
        ahead + back + 0.004,
        [
          [left + lean, foot + 1.3],
          [left + lean + 0.035, foot + 1.24],
          [left + lean + 0.3, foot + 1.35],
          [left + lean + 0.29, foot + 1.42],
        ],
        DARK,
      );
    };
    for (const e of [-1, 1]) {
      round(
        k,
        e * (end - 0.36),
        0.62,
        TOP,
        [
          [0.15, 0],
          [0.19, 0.2],
          [0.17, 0.42],
          [0.001, 0.36],
        ],
        [0.3, 0.17, 0.08],
        12,
      );
      for (let i = 0; i < 6; i += 1)
        stick(
          e * (end - 0.36) + Math.cos(i) * 0.09,
          0.62 + Math.sin(i * 1.7) * 0.08,
          TOP + 0.1,
          (spin(i + e) - 0.5) * 0.3,
          (spin(i * 3) - 0.6) * 0.2,
          i % 3 ? [0.62, 0.44, 0.24] : [0.3, 0.05, 0.05],
        );
    }
    for (let i = 0; i < 9; i += 1)
      stick(-end + 0.12 + i * 0.22, WALL + 0.1, 0.06, 0.03, 0.02, i % 2 ? [0.62, 0.44, 0.24] : [0.5, 0.34, 0.18]);
    for (let i = 0; i < 10; i += 1)
      for (let j = 0; j < 1 + ((i * 7) % 4); j += 1)
        round(
          k,
          ((i % 5) - 2) * 0.17,
          0.46 + Math.floor(i / 5) * 0.2,
          TOP + j * 0.027,
          [
            [0.042, 0],
            [0.042, 0.025],
            [0.001, 0.025],
          ],
          tone(RUBBER, 1 + (j % 2) * 0.6),
          9,
        );
  },
  /** Jam, honey and pickles in jars on two steps, and more on the wall. */
  fair_jam: (k) => {
    const end = table(k, [0.3, 0.33, 0.24]),
      JAMS: Tint[] = [
        [0.34, 0.02, 0.03],
        [0.62, 0.32, 0.03],
        [0.12, 0.03, 0.1],
        [0.5, 0.42, 0.08],
        [0.55, 0.12, 0.02],
      ],
      jar = (left: number, ahead: number, up: number, j: number): void => {
        round(
          k,
          left,
          ahead,
          up,
          [
            [0.052, 0],
            [0.054, 0.1],
            [0.044, 0.12],
          ],
          of(JAMS, j),
          7,
        );
        round(
          k,
          left,
          ahead,
          up + 0.12,
          [
            [0.055, 0],
            [0.058, 0.026],
            [0.001, 0.03],
          ],
          j % 2 ? WHITE : RED,
          7,
        );
      };
    k.put("wood", [0.26, 0.52], [-end + 0.1, end - 0.1], [TOP, TOP + 0.13], GREY(1.1));
    for (let i = 0; i < 13; i += 1) {
      jar((i - 6) * 0.15, 0.39, TOP + 0.13, Math.floor(i / 2));
      jar((i - 6) * 0.15, 0.66, TOP, Math.floor(i / 2) + 2);
    }
    for (const up of [1.0, 1.36]) {
      shelf(k, end, up);
      for (let i = 0; i < 11; i += 1) jar((i - 5) * 0.18, WALL + 0.15, up, Math.floor(i / 3) + (up > 1.2 ? 1 : 3));
    }
  },
  /** Gingerbread houses with a roof of sugar, and trays of biscuits. */
  fair_ginger: (k) => {
    const end = table(k, [0.42, 0.05, 0.045]),
      { kit, spot, z, put } = k;
    const house = (left: number, ahead: number, up: number, s: number): void => {
      put("paint", about(ahead, 0.11 * s), about(left, 0.13 * s), [up, up + 0.15 * s], CAKE);
      const at = (l: number, a: number, h: number): Spot => [...spot(left + l * s, ahead + a * s), z + up + h * s];
      for (const e of [-1, 1]) {
        kit.paint.quad(
          [at(e * 0.17, -0.14, 0.13), at(e * 0.17, 0.14, 0.13), at(0, 0.14, 0.31), at(0, -0.14, 0.31)],
          FLAT,
          [0.86, 0.85, 0.82],
        );
        kit.paint.quad(
          [at(-0.13, e * 0.11, 0.15), at(0.13, e * 0.11, 0.15), at(0, e * 0.11, 0.29), at(0, e * 0.11, 0.29)],
          FLAT,
          CAKE,
        );
      }
      pane(k, ahead + 0.112 * s, about(left, 0.03 * s), [up, up + 0.09 * s], WHITE);
      for (const e of [-1, 1])
        pane(k, ahead + 0.112 * s, about(left + e * 0.08 * s, 0.02 * s), [up + 0.06 * s, up + 0.1 * s], WARM);
    };
    for (const [i, left] of [-0.76, 0, 0.76].entries()) house(left, 0.42, TOP, 1.15 + (i % 2) * 0.35);
    for (const left of [-0.76, 0, 0.76]) {
      put("metal", about(0.76, 0.13), about(left, 0.32), [TOP, TOP + 0.015], GREY(1));
      for (let i = 0; i < 10; i += 1)
        round(
          k,
          left + ((i % 5) - 2) * 0.12,
          0.7 + Math.floor(i / 5) * 0.13,
          TOP + 0.015,
          [
            [0.048, 0],
            [0.046, 0.014],
            [0.001, 0.017],
          ],
          tone(CAKE, 0.9 + (i % 3) * 0.25),
          7,
        );
    }
    shelf(k, end, 1.05);
    for (let i = 0; i < 4; i += 1) house((i - 1.5) * 0.52, WALL + 0.16, 1.05, 0.85);
    wreath(k, 0, WALL + 0.06, 1.64, 0.2);
    for (let i = 0; i < 9; i += 1)
      bulb(k, -end + 0.1 + (i * (end * 2 - 0.2)) / 8, WALL + 0.12, HEAD - 0.05 * (1 - Math.abs(i / 4 - 1)), 0.022);
  },
  /** Candles in all heights, some of them lit, and lanterns. */
  fair_candles: (k) => {
    const end = table(k, [0.2, 0.23, 0.2]),
      WAX: Tint[] = [
        [0.76, 0.7, 0.56],
        [0.45, 0.05, 0.05],
        [0.12, 0.2, 0.13],
        [0.7, 0.52, 0.2],
      ];
    const candle = (left: number, ahead: number, up: number, r: number, high: number, j: number): void => {
      round(
        k,
        left,
        ahead,
        up,
        [
          [r, 0],
          [r, high],
          [0.001, high - 0.004],
        ],
        of(WAX, j),
        8,
      );
      if (j % 3 === 0)
        round(
          k,
          left,
          ahead,
          up + high,
          [
            [0.001, 0],
            [0.011, 0.018],
            [0.001, 0.05],
          ],
          [1.6, 0.95, 0.3],
          4,
          "glow",
        );
    };
    for (let i = 0; i < 20; i += 1)
      candle(
        -end + 0.16 + (i % 10) * 0.2,
        i < 10 ? 0.4 : 0.74,
        TOP,
        0.03 + spin(i) * 0.02,
        i < 10 ? 0.18 + spin(i + 9) * 0.16 : 0.07 + spin(i + 5) * 0.08,
        i,
      );
    shelf(k, end, 1.04);
    for (let i = 0; i < 5; i += 1) {
      const l = (i - 2) * 0.44;
      k.put("metal", about(WALL + 0.15, 0.07), about(l, 0.07), [1.04, 1.06], GREY(0.3));
      for (const e of [-1, 1])
        for (const q of [-1, 1])
          k.put("metal", about(WALL + 0.15 + q * 0.065, 0.006), about(l + e * 0.065, 0.006), [1.06, 1.27], GREY(0.3));
      round(
        k,
        l,
        WALL + 0.15,
        1.27,
        [
          [0.1, 0],
          [0.02, 0.07],
          [0.001, 0.12],
        ],
        DARK,
        4,
      );
      candle(l, WALL + 0.15, 1.06, 0.03, 0.1, 0);
    }
    wreath(k, 0, WALL + 0.06, 1.66, 0.2);
  },
  /** Hats with a bobble, mittens and scarves. */
  fair_wool: (k) => {
    const end = table(k, [0.32, 0.27, 0.2]),
      WOOLS: Tint[] = [
        [0.42, 0.04, 0.05],
        [0.06, 0.15, 0.28],
        [0.68, 0.62, 0.5],
        [0.08, 0.22, 0.12],
        [0.62, 0.36, 0.06],
        [0.3, 0.12, 0.22],
      ];
    for (let i = 0; i < 14; i += 1) {
      const l = ((i % 7) - 3) * 0.28,
        a = i < 7 ? 0.38 : 0.72,
        up = TOP;
      round(
        k,
        l,
        a,
        up,
        [
          [0.098, 0],
          [0.105, 0.05],
          [0.08, 0.13],
          [0.001, 0.17],
        ],
        of(WOOLS, i * 5),
        10,
      );
      round(
        k,
        l,
        a,
        up,
        [
          [0.107, 0],
          [0.11, 0.045],
        ],
        of(WOOLS, i * 5 + 2),
        10,
      );
      round(
        k,
        l,
        a,
        up + 0.15,
        [
          [0.001, 0],
          [0.04, 0.035],
          [0.001, 0.075],
        ],
        of(WOOLS, i * 5 + 2),
        6,
      );
    }
    for (let i = 0; i < 9; i += 1) {
      const l = (i - 4) * 0.23;
      pane(k, WALL + 0.08, about(l, 0.09), [0.98, 1.84], of(WOOLS, i));
      for (let j = 0; j < 3; j += 1)
        pane(k, WALL + 0.085, about(l, 0.09), [1.02 + j * 0.1, 1.06 + j * 0.1], of(WOOLS, i + 2));
    }
    k.put("wood", about(WALL + 0.08, 0.02), [-end + 0.05, end - 0.05], [1.83, 1.87], GREY(1.1));
  },
  /** Wreaths on the wall and small firs in pots. */
  fair_wreaths: (k) => {
    const end = table(k, [0.36, 0.045, 0.04]);
    for (let i = 0; i < 4; i += 1) wreath(k, (i - 1.5) * 0.54, WALL + 0.06, i % 2 ? 1.3 : 1.56, 0.24);
    for (let i = 0; i < 7; i += 1) {
      const l = -end + 0.18 + (i * (end * 2 - 0.36)) / 6,
        a = i % 2 ? 0.74 : 0.44;
      round(
        k,
        l,
        a,
        TOP,
        [
          [0.06, 0],
          [0.08, 0.12],
          [0.001, 0.11],
        ],
        [0.42, 0.18, 0.1],
        8,
      );
      pine(k, l, a, TOP + 0.06, 0.42 + (i % 3) * 0.08);
    }
  },
  /** Wooden trains, blocks, and sleds against the wall. */
  fair_toys: (k) => {
    const end = table(k, [0.09, 0.2, 0.2]),
      { put } = k,
      INKS: Tint[] = [
        [0.5, 0.05, 0.04],
        [0.06, 0.2, 0.36],
        [0.6, 0.4, 0.06],
        [0.1, 0.28, 0.13],
      ];
    for (let t = 0; t < 3; t += 1)
      for (let c = 0; c < 4; c += 1) {
        const l = -end + 0.3 + c * 0.17 + t * 0.62,
          a = 0.4 + (t % 2) * 0.12,
          ink = of(INKS, t + c);
        put("paint", about(a, 0.04), about(l, 0.07), [TOP + 0.03, TOP + (c ? 0.09 : 0.075)], ink);
        if (!c) {
          put("paint", about(a, 0.035), about(l + 0.035, 0.03), [TOP + 0.075, TOP + 0.14], of(INKS, t + 1));
          round(
            k,
            l - 0.035,
            a,
            TOP + 0.07,
            [
              [0.014, 0],
              [0.022, 0.06],
            ],
            DARK,
            6,
          );
        }
        for (const e of [-0.04, 0.04])
          for (const q of [-0.042, 0.042])
            put("paint", about(a + q, 0.006), about(l + e, 0.018), [TOP, TOP + 0.036], GOLD);
      }
    for (let i = 0; i < 16; i += 1)
      put(
        "paint",
        about(0.76 + (i % 3) * 0.02, 0.03),
        about(-end + 0.2 + (i % 11) * 0.17, 0.03),
        i < 11 ? [TOP, TOP + 0.06] : [TOP + 0.06, TOP + 0.12],
        of(INKS, i * 3),
      );
    for (let i = 0; i < 3; i += 1) {
      const l = (i - 1) * 0.68;
      for (const e of [-0.13, 0, 0.13])
        put("wood", about(WALL + 0.13, 0.012), about(l + e, 0.055), [0.86, 1.74], GREY(1.35));
      for (const up of [1.0, 1.3, 1.6])
        put("paint", about(WALL + 0.115, 0.012), about(l, 0.2), [up, up + 0.05], of(INKS, i));
    }
  },
  /** The steel shoe in which an arch stands. */
  shoe: ({ put, half }) => {
    put("stone", about(0, 0.62), [-half, half], [0, 0.36], GREY(0.9));
    put("stone", about(0, 0.56), [-half + 0.06, half - 0.06], [0.36, 0.42], GREY(1));
  },
  /** A tall fir in a tub, with lamps, balls and a star. `size`: how wide it is with its tub, and how high. */
  fir: (k) => {
    const high = k.t.size[1] ?? 9,
      wide = k.half * 0.94,
      tiers = 13,
      points = 26,
      foot = 0.95,
      at = (up: number): number => wide * (1 - up) ** 0.86 + 0.1,
      { kit, spot, z } = k,
      on = (a: number, r: number, up: number): Spot => [...spot(Math.cos(a) * r, Math.sin(a) * r), z + up];
    round(
      k,
      0,
      0,
      0,
      [
        [0.8, 0],
        [0.95, 0.1],
        [1, 0.8],
        [1.06, 0.8],
        [1.06, 0.9],
        [0.94, 0.9],
        [0.001, 0.86],
      ],
      GREY(1.1),
      20,
      "wood",
    );
    round(
      k,
      0,
      0,
      0.8,
      [
        [0.16, 0],
        [0.13, 1],
      ],
      [0.14, 0.08, 0.05],
      8,
    );
    for (let j = 0; j < tiers; j += 1) {
      const u = j / tiers,
        up = foot + u * (high - foot - 0.4),
        r = at(u),
        tall = (high / tiers) * 2 * (1 - u * 0.4);
      kit.paint.sheet(
        [
          Array.from({ length: points * 2 }, (_, q) => on((Math.PI * q) / points + j * 1.7, 0.03, up + tall)),
          Array.from({ length: points * 2 }, (_, q) =>
            on(
              (Math.PI * q) / points + j * 1.7,
              r * (q % 2 ? 0.66 : 0.92 + spin(j * 50 + q) * 0.12),
              up - (q % 2 ? -0.14 : 0.2),
            ),
          ),
        ],
        (row, q) => tone(FIR, row ? (q % 2 ? 0.45 : 1.7 + spin(q + j) * 0.6) : 0.7),
        undefined,
        true,
      );
    }
    const LAMPS = 210,
      BALLS = 64;
    for (let n = 0; n < LAMPS; n += 1) {
      const u = 1 - Math.sqrt(1 - (n + 0.5) / LAMPS),
        a = n * 2.39996;
      bulb(k, Math.cos(a) * at(u) * 0.95, Math.sin(a) * at(u) * 0.95, foot + u * (high - foot - 0.3), 0.045);
    }
    for (let n = 0; n < BALLS; n += 1) {
      const u = 1 - Math.sqrt(1 - (n + 0.5) / BALLS),
        a = n * 2.39996 + 1.1;
      round(
        k,
        Math.cos(a) * at(u) * 0.93,
        Math.sin(a) * at(u) * 0.93,
        foot + u * (high - foot - 0.6) - 0.12,
        [
          [0.001, 0],
          [0.085, 0.05],
          [0.085, 0.12],
          [0.001, 0.17],
        ],
        n % 3 ? tone(RED, 1.2) : GOLD,
        7,
      );
    }
    for (let q = 0; q < 2; q += 1) {
      const star = Array.from({ length: 10 }, (_, n): Point => {
        const a = Math.PI / 2 + (Math.PI * n) / 5,
          r = n % 2 ? 0.14 : 0.34;
        return [Math.cos(a) * r, Math.sin(a) * r];
      });
      for (let n = 0; n < 10; n += 1) {
        const [a, b] = [star[n], star[(n + 1) % 10]],
          p = ([l, up]: Point): Spot => [...(q ? spot(0, l) : spot(l, 0)), z + high + 0.1 + up];
        kit.glow.quad([p([0, 0]), p(a), p(b), p([0, 0])], FLAT, [1.5, 1.05, 0.4]);
      }
    }
    for (let n = 0; n < 11; n += 1) {
      const a = n * 0.571,
        r = 1.3 + spin(n) * 0.25,
        s = 0.14 + spin(n + 4) * 0.1,
        ink = of([RED, FIR, GOLD, [0.08, 0.16, 0.34] as Tint, WHITE], n),
        l = Math.cos(a) * r,
        f = Math.sin(a) * r;
      k.put("paint", about(f, s), about(l, s), [0, s * 1.7], n % 5 === 1 ? tone(ink, 2) : ink);
      k.put("paint", about(f, s + 0.004), about(l, 0.02), [0, s * 1.7 + 0.004], n % 5 === 4 ? RED : WHITE);
      k.put("paint", about(f, 0.02), about(l, s + 0.004), [0, s * 1.7 + 0.004], n % 5 === 4 ? RED : WHITE);
    }
  },
  /** Small lamps on a wire from one side to the other. `size`: how long it is, and how far it hangs down in the middle. */
  garland: (k) => {
    const sag = k.t.size[1] ?? 1,
      n = Math.max(2, Math.round((k.half * 2) / 0.6)),
      at = (j: number): [number, number] => {
        const u = (j / n) * 2 - 1;
        return [u * k.half, -sag * (1 - u * u)];
      };
    for (let j = 0; j < n; j += 1) {
      const [a, p] = at(j),
        [b, q] = at(j + 1);
      upright(
        k,
        0,
        [
          [a, p],
          [b, q],
          [b, q + 0.02],
          [a, p + 0.02],
        ],
        DARK,
      );
      if (j) bulb(k, a, 0, p - 0.07, 0.07);
    }
  },
};
