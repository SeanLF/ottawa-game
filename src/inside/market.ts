import type { Stuff } from "./fittings.ts";
import type { Tools } from "./joinery.ts";
import type { Spot, Tint } from "./shell.ts";

type Range = [number, number];
const GREY = (v: number): Tint => [v, v, v],
  about = (mid: number, half: number): Range => [mid - half, mid + half],
  tone = (t: Tint, k: number): Tint => [t[0] * k, t[1] * k, t[2] * k],
  of = <T>(all: readonly T[], k: number): T => all[((k % all.length) + all.length) % all.length];
const CREAM: Tint = [0.8, 0.74, 0.6],
  DARK: Tint = [0.03, 0.028, 0.026],
  SLATE: Tint = [0.05, 0.055, 0.06],
  ICE: Tint = [0.78, 0.86, 0.9],
  CASE: Tint = [0.62, 0.74, 0.78],
  CRATE: Tint = [0.42, 0.27, 0.13],
  LINEN: Tint = [0.72, 0.66, 0.54],
  STEEL: Tint = [0.42, 0.44, 0.45],
  LIT: Tint = [1.1, 0.95, 0.7],
  LEAF: Tint = [0.07, 0.2, 0.05],
  CRUST: Tint = [0.5, 0.24, 0.07],
  SYRUP: Tint = [0.42, 0.13, 0.02],
  ENAMEL: Tint = [0.5, 0.03, 0.025];
const FRUIT: Tint[] = [
    [0.55, 0.03, 0.03],
    [0.25, 0.42, 0.06],
    [0.85, 0.36, 0.03],
    [0.8, 0.62, 0.08],
    [0.18, 0.03, 0.12],
    [0.7, 0.16, 0.1],
  ],
  ROOTS: Tint[] = [
    [0.8, 0.28, 0.03],
    [0.12, 0.3, 0.06],
    [0.5, 0.36, 0.18],
    [0.6, 0.02, 0.03],
    [0.2, 0.42, 0.1],
    [0.75, 0.7, 0.55],
  ],
  PETALS: Tint[] = [
    [0.85, 0.12, 0.2],
    [0.9, 0.62, 0.08],
    [0.82, 0.78, 0.74],
    [0.42, 0.18, 0.6],
    [0.88, 0.4, 0.5],
    [0.9, 0.3, 0.06],
  ],
  RINDS: Tint[] = [
    [0.82, 0.56, 0.16],
    [0.78, 0.7, 0.5],
    [0.6, 0.08, 0.05],
    [0.72, 0.42, 0.12],
    [0.3, 0.2, 0.12],
  ],
  WOOLS: Tint[] = [
    [0.5, 0.05, 0.05],
    [0.07, 0.16, 0.3],
    [0.75, 0.7, 0.6],
    [0.1, 0.24, 0.13],
    [0.7, 0.42, 0.08],
    [0.25, 0.1, 0.2],
  ],
  CLAYS: Tint[] = [
    [0.14, 0.26, 0.34],
    [0.55, 0.3, 0.16],
    [0.7, 0.66, 0.58],
    [0.16, 0.3, 0.2],
  ];
/** How thick its sides are, where the back shelf ends, where the counter begins and ends, and how high its top is. */
const WALL = 0.07,
  BACK = -1.02,
  INNER = 0.62,
  OUTER = 1.3,
  TOP = 0.96,
  SIGN: Range = [2.72, 3.24],
  /** The board that the guests of the kitchen eat at. */ BAR = 0.76;

const ball = ({ kit, spot, z }: Tools, left: number, ahead: number, up: number, r: number, tint: Tint, n = 6): void => {
  kit.paint.turned(
    spot(left, ahead),
    z + up,
    [
      [r * 0.8, r * 0.3],
      [r * 0.95, r * 1.15],
      [0.001, r * 1.95],
    ],
    tint,
    n,
  );
};
const round = (
  { kit, spot, z }: Tools,
  left: number,
  ahead: number,
  up: number,
  section: readonly (readonly [number, number])[],
  tint: Tint,
  n = 10,
  stuff: Stuff = "paint",
): void => {
  kit[stuff].turned(spot(left, ahead), z + up, section, tint, n);
};
/** A lamp with a shade of enamel on a long cord. */
const shade = (k: Tools, left: number, ahead: number, up: number, cord: number): void => {
  round(
    k,
    left,
    ahead,
    up + 0.2,
    [
      [0.012, 0],
      [0.012, cord],
    ],
    DARK,
    4,
  );
  round(
    k,
    left,
    ahead,
    up,
    [
      [0.25, 0],
      [0.22, 0.06],
      [0.07, 0.17],
      [0.04, 0.25],
    ],
    ENAMEL,
    12,
  );
  round(
    k,
    left,
    ahead,
    up + 0.012,
    [
      [0.001, 0],
      [0.21, 0.001],
    ],
    LIT,
    8,
    "glow",
  );
};
/** A box of slats, tipped to the front, with what lies in it. */
const crate = (
  k: Tools,
  left: number,
  ahead: number,
  up: number,
  wide: number,
  deep: number,
  fill: (left: number, ahead: number, up: number, n: number) => void,
): void => {
  k.put("paint", about(ahead, deep / 2), about(left, wide / 2), [up, up + 0.05], tone(CRATE, 0.6));
  for (const e of [-1, 1]) {
    k.put("paint", about(ahead + e * (deep / 2 - 0.01), 0.01), about(left, wide / 2), [up, up + 0.15], CRATE);
    k.put(
      "paint",
      about(ahead, deep / 2),
      about(left + e * (wide / 2 - 0.01), 0.01),
      [up, up + 0.17],
      tone(CRATE, 1.15),
    );
  }
  const across = Math.max(2, Math.round(wide / 0.15)),
    rows = Math.max(2, Math.round(deep / 0.15));
  for (let i = 0; i < across; i += 1)
    for (let j = 0; j < rows; j += 1)
      fill(
        left + ((i + 0.5 - across / 2) * (wide - 0.06)) / across,
        ahead + ((j + 0.5 - rows / 2) * (deep - 0.06)) / rows,
        up + 0.07 + ((i * 3 + j * 5) % 3) * 0.016,
        i + j * across,
      );
};
/** A counter with panels, its top proud to the front. */
const counter = ({ put, half }: Tools, tint: Tint, stuff: Stuff = "paint", top: Tint = GREY(1.1)): void => {
  const n = Math.max(2, Math.round((half * 2) / 0.7)),
    end = half - WALL,
    each = (end * 2) / n;
  put(stuff, [INNER, OUTER], [-end, end], [0.08, TOP - 0.05], tint);
  put("paint", [INNER + 0.04, OUTER - 0.05], [-end, end], [0, 0.08], DARK);
  for (let k = 0; k < n; k += 1)
    put(
      stuff,
      [OUTER, OUTER + 0.018],
      about(-end + each * (k + 0.5), each * 0.42),
      [0.18, TOP - 0.16],
      tone(tint, 1.25),
    );
  put("wood", [INNER - 0.04, OUTER + 0.06], [-end, end], [TOP - 0.05, TOP], top);
};
/** A case of glass on the counter, `boards` shelves over each other. */
const vitrine = ({ put }: Tools, [from, to]: Range, high = 0.44): void => {
  const mid = (from + to) / 2,
    half = (to - from) / 2;
  put("metal", about(OUTER - 0.02, 0.012), about(mid, half), [TOP, TOP + 0.03], GREY(1));
  put("metal", about(OUTER - 0.14, 0.18), about(mid, half), [TOP + high, TOP + high + 0.025], GREY(1.1));
  for (const s of [from + 0.012, to - 0.012]) {
    put("metal", about(OUTER - 0.02, 0.012), about(s, 0.012), [TOP, TOP + high], GREY(1));
    put("metal", about(INNER + 0.32, 0.012), about(s, 0.012), [TOP, TOP + high], GREY(1));
  }
  put("glow", about(OUTER - 0.05, 0.012), about(mid, half - 0.03), [TOP + high - 0.02, TOP + high], LIT);
};
const till = ({ put }: Tools, left: number): void => {
  put("paint", about(INNER + 0.18, 0.13), about(left, 0.16), [TOP, TOP + 0.09], DARK);
  put("paint", about(INNER + 0.2, 0.02), about(left, 0.15), [TOP + 0.09, TOP + 0.31], SLATE);
  put("glow", [INNER + 0.172, INNER + 0.18], about(left, 0.13), [TOP + 0.11, TOP + 0.29], tone(CASE, 0.6));
};
/** A cloth in stripes that comes out over the counter, with a fringe. */
const awning = ({ kit, half, spot, z }: Tools, tint: Tint): void => {
  const n = Math.max(5, Math.round((half * 2) / 0.42) | 1),
    each = (half * 2) / n,
    at = (left: number, ahead: number, up: number): Spot => [...spot(left, ahead), z + up];
  for (let k = 0; k < n; k += 1) {
    const a = -half + each * k,
      b = a + each,
      ink = k % 2 ? CREAM : tint;
    kit.paint.quad(
      [at(a, 1.46, 2.7), at(b, 1.46, 2.7), at(b, 2.14, 2.42), at(a, 2.14, 2.42)],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      ink,
    );
    kit.paint.quad(
      [
        at(a, 2.14, 2.42),
        at(b, 2.14, 2.42),
        at((a + b) / 2 + each * 0.28, 2.15, 2.25),
        at((a + b) / 2 - each * 0.28, 2.15, 2.25),
      ],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      tone(ink, 0.88),
    );
  }
};
/** The shop round its goods: a wall of boards behind, posts, a board for its name, shelves on the back wall and lamps over the counter. */
const shop = (
  k: Tools,
  { paint, cloth, shelves = 3 }: { paint: Tint; cloth?: Tint; shelves?: number },
  goods: (left: number, up: number, n: number) => void,
): void => {
  const { put, half } = k,
    n = Math.max(2, Math.round((half * 2) / 1.25)),
    each = (half * 2 - 0.2) / n;
  put("wood", [-1.5, -1.42], [-half, half], [0, 3], GREY(0.9));
  for (const e of [-1, 1]) {
    put("wood", [-1.42, 1.42], about(e * (half - 0.03), 0.03), [0, 1.2], GREY(1));
    for (const a of [-0.1, 1.42]) put("wood", about(a, 0.06), about(e * (half - 0.06), 0.06), [0, SIGN[1]], GREY(0.92));
    put("wood", [-1.42, 1.48], about(e * (half - 0.05), 0.05), [2.9, 3.02], GREY(0.92));
  }
  put("paint", [1.42, 1.5], [-half, half], SIGN, paint);
  for (const up of SIGN) put("wood", [1.4, 1.53], [-half - 0.02, half + 0.02], about(up, 0.03), GREY(0.95));
  put("wood", [-1.42, BACK + 0.06], [-half + 0.06, half - 0.06], [0, 0.86], GREY(1));
  put("wood", [-1.42, BACK + 0.1], [-half + 0.06, half - 0.06], [0.86, 0.91], GREY(1.3));
  for (let s = 0; s < shelves; s += 1) {
    const up = 0.91 + s * 0.5;
    if (s) put("wood", [-1.42, BACK - 0.06], [-half + 0.06, half - 0.06], [up - 0.035, up], GREY(1.25));
    for (let i = 0; i < n; i += 1) goods(-half + 0.1 + each * (i + 0.5), up, i + s * n);
  }
  if (cloth) awning(k, cloth);
  for (const e of half > 2.6 ? [-0.6, 0, 0.6] : [-0.5, 0.5]) shade(k, half * 2 * e * 0.9, 0.9, 2.2, 0.75);
};
const jar = (k: Tools, left: number, up: number, tint: Tint, r = 0.06, high = 0.17): void => {
  round(
    k,
    left,
    -1.24,
    up,
    [
      [r, 0],
      [r, high * 0.78],
      [r * 0.7, high * 0.86],
    ],
    tint,
    8,
  );
  round(
    k,
    left,
    -1.24,
    up + high * 0.86,
    [
      [r * 0.78, 0],
      [r * 0.78, high * 0.16],
      [0.001, high * 0.16],
    ],
    CREAM,
    8,
  );
};
/** A fish on its side: from its nose to its tail. */
const fish = ({ kit, spot, z }: Tools, left: number, ahead: number, up: number, long: number, tint: Tint): void => {
  const rows = [
    [0, 0.01, 0.01],
    [0.16, 0.055, 0.03],
    [0.4, 0.075, 0.042],
    [0.7, 0.045, 0.026],
    [0.86, 0.016, 0.012],
    [1, 0.07, 0.008],
  ];
  kit.paint.sheet(
    rows.map(([s, wide, high]) =>
      [-1, -0.4, 0.4, 1].map(
        (e): Spot => [
          ...spot(left + e * wide * long * 1.6, ahead + (0.5 - s) * long),
          z + up + high * long * 2 * (1 - e * e * 0.9),
        ],
      ),
    ),
    (_, c) => tone(tint, c % 3 ? 1 : 0.55),
  );
};
/** Trays on three steps before the counter, for what one chooses oneself. */
const steps = (
  k: Tools,
  each: number,
  fill: (kind: number) => (left: number, ahead: number, up: number, n: number) => void,
): void => {
  const { put, half } = k,
    n = Math.floor((half * 2 - 0.1) / each);
  for (let s = 0; s < 3; s += 1) {
    const up = 0.42 + s * 0.2,
      ahead = 1.3 - s * 0.38;
    put("wood", about(ahead, 0.19), [-half + 0.03, half - 0.03], [0, up], GREY(0.85 - s * 0.06));
    for (let i = 0; i < n; i += 1) crate(k, (i + 0.5 - n / 2) * each, ahead, up, each - 0.05, 0.36, fill(i + s * 4));
  }
};
const plain =
  (tint: Tint, r: number): ((k: Tools) => (left: number, ahead: number, up: number, n: number) => void) =>
  (k) =>
  (left, ahead, up, n) => {
    ball(k, left, ahead, up, r, tone(tint, 0.86 + (n % 4) * 0.09), 5);
  };
const bucket = (k: Tools, left: number, ahead: number, up: number, kind: number): void => {
  round(
    k,
    left,
    ahead,
    up,
    [
      [0.1, 0],
      [0.135, 0.26],
      [0.12, 0.25],
      [0.001, 0.22],
    ],
    of([STEEL, SLATE, [0.3, 0.4, 0.36] as Tint], kind),
    8,
  );
  round(
    k,
    left,
    ahead,
    up + 0.24,
    [
      [0.05, 0],
      [0.15, 0.16],
      [0.001, 0.24],
    ],
    LEAF,
    5,
  );
  for (let j = 0; j < 8; j += 1) {
    const a = j * 2.4,
      r = 0.035 + 0.055 * Math.sqrt(j);
    ball(
      k,
      left + r * Math.cos(a),
      ahead + r * Math.sin(a),
      up + 0.4 + 0.05 * Math.cos(j * 1.7) - r * 0.4,
      0.042,
      tone(of(PETALS, kind), 0.85 + (j % 3) * 0.12),
      4,
    );
  }
};
const chalk = ({ put }: Tools, left: number, up: number): void => {
  put("wood", [-1.42, -1.39], about(left, 0.62), [up, up + 0.62], GREY(1));
  put("paint", [-1.39, -1.384], about(left, 0.58), [up + 0.04, up + 0.58], DARK);
  for (let j = 0; j < 5; j += 1) {
    put(
      "paint",
      [-1.384, -1.38],
      [left - 0.5, left - 0.5 + 0.3 + ((j * 7) % 4) * 0.08],
      about(up + 0.5 - j * 0.1, 0.014),
      j ? CREAM : [0.8, 0.5, 0.15],
    );
    put("paint", [-1.384, -1.38], [left + 0.36, left + 0.48], about(up + 0.5 - j * 0.1, 0.012), CREAM);
  }
};

/** The shops of a covered market, each one a single thing: its front looks into the passage, 1.5 m before its middle. */
export const MARKET: Record<string, (k: Tools) => void> = {
  /** Draws nothing: what a model from a file stands on, so that it keeps him out. */
  space: () => {},
  shop_cheese: (k) => {
    const wheel = (left: number, ahead: number, up: number, r: number, h: number, n: number): void => {
      round(
        k,
        left,
        ahead,
        up,
        [
          [r, 0],
          [r, h * 0.85],
          [r * 0.93, h],
          [0.001, h],
        ],
        of(RINDS, n),
        9,
      );
    };
    shop(k, { paint: [0.5, 0.3, 0.05] }, (left, up, n) => {
      for (const [j, q] of [-0.32, 0.02, 0.36].entries())
        for (let s = 0; s < 1 + ((n + j) % 3); s += 1)
          wheel(left + q, -1.22, up + s * 0.115, 0.15 - s * 0.012, 0.11, n * 2 + j);
    });
    counter(k, [0.62, 0.55, 0.4]);
    vitrine(k, [-k.half + 0.05, k.half - 0.55]);
    till(k, k.half - 0.3);
    for (let i = 0, s = -k.half + 0.24; s < k.half - 0.7; i += 1, s += 0.31) {
      if (i % 3 === 1)
        for (let e = 0; e < 3; e += 1)
          k.put(
            "paint",
            about(1.12, 0.13),
            about(s - 0.09 + e * 0.09, 0.033),
            [TOP, TOP + 0.09 + (e % 2) * 0.03],
            tone(of(RINDS, i), 1.15),
          );
      else wheel(s, 1.08, TOP, 0.13, 0.09 + (i % 2) * 0.05, i);
      k.put("paint", about(1.26, 0.005), about(s, 0.045), [TOP + 0.01, TOP + 0.07], CREAM);
    }
  },
  shop_fish: (k) => {
    shop(k, { paint: [0.04, 0.16, 0.24], shelves: 2 }, (left, up, n) => {
      for (const q of [-0.36, -0.12, 0.12, 0.36]) jar(k, left + q, up, n % 2 ? [0.5, 0.56, 0.5] : [0.6, 0.3, 0.2]);
    });
    const { put, half, kit, spot, z } = k,
      at = (left: number, ahead: number, up: number): Spot => [...spot(left, ahead), z + up];
    put("paint", [INNER, OUTER], [-half + WALL, half - WALL], [0.08, 0.82], [0.2, 0.42, 0.46]);
    for (let s = -half + 0.1, i = 0; s < half - 0.05; s += 0.2, i += 1)
      for (let j = 0; j < 4; j += 1)
        put(
          "paint",
          [OUTER, OUTER + 0.008],
          about(s, 0.092),
          [0.12 + j * 0.175, 0.28 + j * 0.175],
          tone([0.24, 0.5, 0.54], 0.8 + ((i * 3 + j * 5) % 4) * 0.12),
        );
    kit.paint.quad(
      [
        at(-half + 0.03, INNER, 1.12),
        at(half - 0.6, INNER, 1.12),
        at(half - 0.6, OUTER + 0.12, 0.86),
        at(-half + 0.03, OUTER + 0.12, 0.86),
      ],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      ICE,
    );
    put("metal", about(OUTER + 0.13, 0.015), [-half, half - 0.58], [0.8, 0.94], GREY(1));
    put("paint", [INNER, OUTER + 0.12], [-half + 0.03, half - 0.6], [0.78, 0.86], STEEL);
    put("wood", [INNER - 0.04, OUTER + 0.06], [half - 0.58, half], [0.82, TOP], GREY(1.1));
    till(k, half - 0.3);
    const bed = (ahead: number): number => 1.12 - ((ahead - INNER) / (OUTER + 0.12 - INNER)) * 0.26 + 0.012,
      inks: Tint[] = [
        [0.3, 0.36, 0.4],
        [0.62, 0.28, 0.18],
        [0.42, 0.42, 0.36],
        [0.2, 0.28, 0.34],
      ];
    for (let i = 0, s = -half + 0.2; s < half - 0.75; i += 1, s += 0.17) {
      const what = Math.floor(i / 4) % 3;
      if (what === 1)
        for (const a of [0.76, 0.96, 1.16, 1.32])
          put(
            "paint",
            about(a, 0.075),
            about(s, 0.06),
            [bed(a), bed(a) + 0.035],
            tone([0.86, 0.32, 0.16], 0.9 + (i % 3) * 0.08),
          );
      else {
        fish(k, s, 1.02, bed(1.06), 0.62, of(inks, i >> 2));
        if (what === 2) for (const a of [0.74, 1.3]) ball(k, s + 0.08, a, bed(a), 0.03, [0.85, 0.75, 0.1], 5);
      }
    }
    for (const s of [-half * 0.55, half * 0.1]) {
      put("paint", about(1.12, 0.004), about(s, 0.09), [1.06, 1.18], CREAM);
      put("paint", about(1.125, 0.004), about(s, 0.06), [1.1, 1.12], DARK);
    }
  },
  shop_maple: (k) => {
    const flask = (left: number, ahead: number, up: number, s: number): void => {
        round(
          k,
          left,
          ahead,
          up,
          [
            [0.035, 0],
            [0.036, 0.1],
            [0.012, 0.145],
            [0.012, 0.17],
          ].map(([r, h]) => [r * s, h * s] as const),
          tone(SYRUP, 1.3),
          6,
        );
        round(
          k,
          left,
          ahead,
          up + 0.165 * s,
          [
            [0.016 * s, 0],
            [0.016 * s, 0.025 * s],
            [0.001, 0.025 * s],
          ],
          ENAMEL,
          5,
        );
      },
      tin = (left: number, ahead: number, up: number, n: number): void => {
        round(
          k,
          left,
          ahead,
          up,
          [
            [0.055, 0],
            [0.055, 0.13],
            [0.001, 0.13],
          ],
          n % 3 ? CREAM : ENAMEL,
          7,
        );
        round(
          k,
          left,
          ahead,
          up + 0.04,
          [
            [0.0565, 0],
            [0.0565, 0.05],
          ],
          n % 3 ? ENAMEL : CREAM,
          7,
        );
      };
    shop(k, { paint: ENAMEL, cloth: ENAMEL }, (left, up, n) => {
      for (let j = 0; j < 7; j += 1)
        if (n % 2) flask(left - 0.4 + j * 0.13, -1.2, up, 1.25);
        else {
          tin(left - 0.4 + j * 0.13, -1.22, up, n + j);
          if (j % 2) tin(left - 0.4 + j * 0.13, -1.22, up + 0.132, n + j + 1);
        }
    });
    counter(k, [0.5, 0.34, 0.2], "paint");
    till(k, k.half - 0.3);
    for (let i = 0, s = -k.half + 0.2; s < k.half - 0.6; i += 1, s += 0.15) {
      const what = Math.floor(i / 5) % 3;
      if (what === 0) for (const a of [0.8, 0.98, 1.16]) flask(s, a, TOP + (1.16 - a) * 0.4, 1.15);
      else if (what === 1) for (const a of [0.85, 1.02, 1.19]) tin(s, a, TOP, i);
      else
        k.put(
          "paint",
          about(1, 0.26),
          about(s, 0.062),
          [TOP, TOP + 0.06 + (i % 2) * 0.05],
          of([CREAM, ENAMEL, SYRUP], i),
        );
    }
  },
  shop_flowers: (k) => {
    shop(k, { paint: [0.05, 0.2, 0.1], cloth: [0.07, 0.3, 0.16], shelves: 2 }, (left, up, n) => {
      for (const [j, q] of [-0.3, 0.05, 0.38].entries()) {
        round(
          k,
          left + q,
          -1.2,
          up,
          [
            [0.06, 0],
            [0.09, 0.14],
            [0.001, 0.13],
          ],
          of(CLAYS, n + j),
          9,
        );
        round(
          k,
          left + q,
          -1.2,
          up + 0.12,
          [
            [0.03, 0],
            [0.12, 0.1],
            [0.07, 0.24],
            [0.001, 0.26],
          ],
          tone(LEAF, 1 + (j % 2) * 0.5),
          6,
        );
      }
    });
    const { put, half } = k,
      n = Math.floor((half * 2 - 0.1) / 0.36);
    for (let s = 0; s < 3; s += 1) {
      put(
        "wood",
        about(1.32 - s * 0.36, 0.18),
        [-half + 0.03, half - (s === 2 ? 0.6 : 0.03)],
        [0, 0.1 + s * 0.26],
        GREY(0.9),
      );
      for (let i = 0; i < n - (s === 2 ? 2 : 0); i += 1)
        bucket(k, -half + 0.23 + i * 0.36, 1.32 - s * 0.36, 0.1 + s * 0.26, i * 2 + s * 5 + (i >> 1));
    }
    put("wood", [INNER, OUTER - 0.1], [half - 0.58, half], [0, TOP], GREY(1));
    till(k, half - 0.3);
  },
  shop_bread: (k) => {
    const loaf = (left: number, ahead: number, up: number, long: number, n: number): void => {
      const tint = tone(CRUST, 1 + (n % 3) * 0.18);
      k.put("paint", about(ahead, 0.06), about(left, long / 2), [up, up + 0.07], tint);
      k.put("paint", about(ahead, 0.042), about(left, long / 2 - 0.02), [up + 0.07, up + 0.1], tone(tint, 1.3));
    };
    shop(k, { paint: [0.36, 0.2, 0.08], cloth: [0.72, 0.42, 0.1] }, (left, up, n) => {
      if (n % 3 === 1)
        for (let j = 0; j < 8; j += 1)
          round(
            k,
            left - 0.42 + j * 0.12,
            -1.2,
            up,
            [
              [0.03, 0],
              [0.036, 0.2],
              [0.028, 0.42],
              [0.001, 0.46],
            ],
            tone(CRUST, 1.1 + (j % 3) * 0.15),
            6,
          );
      else
        for (const q of [-0.3, 0.02, 0.34])
          for (let s = 0; s < 2; s += 1) loaf(left + q, -1.2, up + s * 0.1, 0.27, n + s);
    });
    counter(k, [0.72, 0.64, 0.5]);
    vitrine(k, [-k.half + 0.05, k.half * 0.2], 0.38);
    till(k, k.half - 0.3);
    for (let i = 0, s = -k.half + 0.18; s < k.half - 0.6; i += 1, s += 0.16)
      for (const a of [0.86, 1.02, 1.18])
        if (s < k.half * 0.2) {
          if ((i >> 2) % 2)
            round(
              k,
              s,
              a,
              TOP,
              [
                [0.062, 0],
                [0.066, 0.03],
                [0.05, 0.055],
                [0.022, 0.05],
                [0.02, 0.02],
              ],
              tone(CRUST, 1.25),
              9,
            );
          else
            k.put(
              "paint",
              about(a, 0.05),
              about(s, 0.055),
              [TOP, TOP + 0.05],
              of(
                [
                  [0.7, 0.4, 0.14],
                  [0.32, 0.12, 0.05],
                  [0.82, 0.62, 0.5],
                ] as Tint[],
                i,
              ),
            );
        } else if (i % 2) loaf(s, a, TOP, 0.28, i);
  },
  shop_fruit: (k) => {
    shop(k, { paint: [0.12, 0.26, 0.06], cloth: [0.2, 0.42, 0.08], shelves: 2 }, (left, up, n) => {
      for (const q of [-0.36, -0.18, 0, 0.18, 0.36]) jar(k, left + q, up, tone(of(FRUIT, n), 0.7));
    });
    steps(k, 0.5, (kind) => plain(of(FRUIT, kind), kind % 6 === 4 ? 0.04 : 0.056)(k));
    till(k, k.half - 0.3);
    k.put("wood", [INNER - 0.1, INNER + 0.32], [k.half - 0.56, k.half - 0.04], [0, TOP], GREY(0.9));
  },
  shop_greens: (k) => {
    shop(k, { paint: [0.3, 0.14, 0.04], cloth: [0.62, 0.22, 0.05], shelves: 2 }, (left, up, n) => {
      for (const q of [-0.3, 0.1])
        k.put("paint", about(-1.2, 0.13), about(left + q, 0.17), [up, up + 0.22], n % 2 ? CRATE : LINEN);
    });
    steps(k, 0.5, (kind) => (left, ahead, up, n) => {
      const what = kind % 5;
      if (what === 0)
        round(
          k,
          left,
          ahead,
          up,
          [
            [0.02, 0],
            [0.034, 0.05],
            [0.012, 0.13],
            [0.001, 0.14],
          ],
          ROOTS[0],
          5,
        );
      else if (what === 1)
        round(
          k,
          left,
          ahead,
          up - 0.02,
          [
            [0.03, 0],
            [0.085, 0.07],
            [0.06, 0.13],
            [0.001, 0.14],
          ],
          tone(ROOTS[4], 0.7 + (n % 3) * 0.25),
          6,
        );
      else
        ball(
          k,
          left,
          ahead,
          up,
          what === 2 ? 0.05 : 0.058,
          tone(of(ROOTS, kind + (what === 3 ? 0 : 1)), 0.85 + (n % 3) * 0.12),
          5,
        );
    });
    till(k, k.half - 0.3);
    k.put("wood", [INNER - 0.1, INNER + 0.32], [k.half - 0.56, k.half - 0.04], [0, TOP], GREY(0.9));
  },
  shop_coffee: (k) => {
    const { put, half } = k;
    shop(k, { paint: [0.09, 0.05, 0.03] }, (left, up, n) => {
      if (n % 3 === 2)
        for (let j = 0; j < 6; j += 1)
          round(
            k,
            left - 0.38 + j * 0.15,
            -1.2,
            up,
            [
              [0.03, 0],
              [0.045, 0.08],
              [0.04, 0.08],
              [0.001, 0.06],
            ],
            of(CLAYS, j),
            8,
          );
      else
        for (const q of [-0.36, -0.12, 0.12, 0.36]) {
          put(
            "paint",
            about(-1.2, 0.05),
            about(left + q, 0.08),
            [up, up + 0.25],
            of(
              [
                [0.12, 0.07, 0.04],
                [0.4, 0.1, 0.05],
                [0.55, 0.45, 0.3],
              ] as Tint[],
              n + Math.round(q * 9),
            ),
          );
          put("paint", about(-1.146, 0.003), about(left + q, 0.05), [up + 0.08, up + 0.16], CREAM);
        }
    });
    counter(k, [0.16, 0.1, 0.06], "wood", GREY(1.2));
    till(k, half - 0.3);
    vitrine(k, [-half + 0.05, -half + 1.2], 0.36);
    for (let i = 0; i < 6; i += 1)
      for (const a of [0.9, 1.1])
        round(
          k,
          -half + 0.2 + i * 0.17,
          a,
          TOP,
          [
            [0.05, 0],
            [0.066, 0.045],
            [0.001, 0.07],
          ],
          tone(CRUST, 0.6 + (i % 3) * 0.35),
          8,
        );
    const mid = Math.min(half - 1.1, -half + 2);
    put("metal", about(INNER + 0.3, 0.24), about(mid, 0.44), [TOP + 0.06, TOP + 0.46], GREY(1.1));
    put("paint", about(INNER + 0.3, 0.26), about(mid, 0.46), [TOP + 0.34, TOP + 0.4], ENAMEL);
    for (const e of [-1, 1]) {
      put("metal", about(INNER + 0.02, 0.05), about(mid + e * 0.2, 0.05), [TOP + 0.22, TOP + 0.3], GREY(0.6));
      put("metal", about(INNER + 0.3, 0.2), about(mid + e * 0.38, 0.03), [TOP, TOP + 0.06], GREY(0.5));
    }
    for (let i = 0; i < 6; i += 1)
      round(
        k,
        mid - 0.36 + i * 0.14,
        INNER + 0.32,
        TOP + 0.46,
        [
          [0.03, 0],
          [0.042, 0.07],
          [0.001, 0.05],
        ],
        CREAM,
        7,
      );
    for (const [e, s] of [
      [-1, 1],
      [-0.55, 0.85],
    ])
      round(
        k,
        half * e + 0.35,
        1.5,
        0,
        [
          [0.2 * s, 0],
          [0.24 * s, 0.2 * s],
          [0.2 * s, 0.46 * s],
          [0.13 * s, 0.52 * s],
          [0.18 * s, 0.6 * s],
          [0.12 * s, 0.56 * s],
          [0.001, 0.52 * s],
        ],
        LINEN,
        10,
      );
  },
  shop_crafts: (k) => {
    const { put, half } = k;
    shop(k, { paint: [0.07, 0.12, 0.22] }, (left, up, n) => {
      if (n % 3 === 0)
        for (const q of [-0.26, 0.18])
          for (let s = 0; s < 4; s += 1)
            put(
              "paint",
              about(-1.2, 0.15),
              about(left + q, 0.18),
              [up + s * 0.085, up + s * 0.085 + 0.075],
              of(WOOLS, n + s + Math.round(q * 8)),
            );
      else
        for (const [j, q] of [-0.34, -0.06, 0.24].entries())
          round(
            k,
            left + q,
            -1.2,
            up,
            j % 2
              ? [
                  [0.06, 0],
                  [0.1, 0.09],
                  [0.05, 0.2],
                  [0.065, 0.24],
                  [0.001, 0.2],
                ]
              : [
                  [0.05, 0],
                  [0.13, 0.09],
                  [0.12, 0.09],
                  [0.001, 0.03],
                ],
            of(CLAYS, n + j),
            10,
          );
    });
    counter(k, [0.2, 0.28, 0.32]);
    till(k, half - 0.3);
    put("wood", about(1.2, 0.02), [-half + 0.1, half - 0.1], [2.2, 2.24], GREY(0.9));
    for (let i = 0, s = -half + 0.28; s < half - 0.2; i += 1, s += 0.3) {
      const tint = of(WOOLS, i * 5 + 1),
        low = i % 3 === 1 ? 1.72 : 1.9;
      put("paint", about(1.2, 0.025), about(s, i % 3 === 1 ? 0.07 : 0.09), [low, 2.2], tint);
      put("paint", about(1.2, 0.027), about(s, i % 3 === 1 ? 0.071 : 0.091), [low + 0.06, low + 0.1], CREAM);
      if (i % 3 !== 1) put("paint", about(1.2, 0.024), about(s + 0.11, 0.025), [low + 0.08, low + 0.2], tint);
    }
    for (let i = 0, s = -half + 0.25; s < half - 0.6; i += 1, s += 0.34) {
      const what = i % 3;
      if (what === 0) {
        put("wood", about(1, 0.06), about(s, 0.12), [TOP + 0.05, TOP + 0.13], GREY(1.5));
        put("wood", about(1, 0.05), about(s - 0.03, 0.06), [TOP + 0.13, TOP + 0.2], GREY(1.2));
        for (const e of [-1, 1])
          for (const f of [-1, 1])
            put("paint", about(1 + f * 0.06, 0.012), about(s + e * 0.08, 0.032), [TOP, TOP + 0.064], ENAMEL);
      } else if (what === 1)
        for (let j = 0; j < 3; j += 1)
          round(
            k,
            s,
            0.8 + j * 0.2,
            TOP,
            [
              [0.05, 0],
              [0.05, 0.12],
              [0.04, 0.12],
              [0.001, 0.02],
            ],
            of(CLAYS, i + j),
            9,
          );
      else
        for (let j = 0; j < 3; j += 1)
          put("paint", about(1, 0.15), about(s, 0.13), [TOP + j * 0.05, TOP + j * 0.05 + 0.042], of(WOOLS, i + j));
    }
  },
  /** A kitchen with a long bar and stools before it. */
  shop_grill: (k) => {
    const { put, half } = k;
    shop(k, { paint: [0.5, 0.12, 0.03], shelves: 1 }, (left, up, n) => {
      if (n % 2) {
        put("metal", about(-1.2, 0.2), about(left, 0.5), [up, up + 0.12], GREY(0.7));
        for (let j = 0; j < 5; j += 1)
          put(
            "paint",
            about(-1.2, 0.13),
            about(left - 0.36 + j * 0.18, 0.055),
            [up + 0.12, up + 0.15],
            of(
              [
                [0.3, 0.1, 0.05],
                [0.7, 0.42, 0.1],
              ] as Tint[],
              j,
            ),
          );
      } else
        for (const [q, s] of [
          [-0.28, 1],
          [0.14, 0.8],
          [0.42, 0.6],
        ])
          round(
            k,
            left + q,
            -1.2,
            up,
            [
              [0.15 * s, 0],
              [0.15 * s, 0.24 * s],
              [0.16 * s, 0.25 * s],
              [0.02, 0.28 * s],
              [0.02, 0.32 * s],
              [0.001, 0.32 * s],
            ],
            q > 0.1 ? ENAMEL : STEEL,
            12,
          );
    });
    put("metal", [-1.42, -0.8], [-half * 0.5, half * 0.5], [2.1, 2.5], GREY(0.8));
    for (const e of [-1, 1]) chalk(k, e * half * 0.72, 1.55);
    counter(k, [0.3, 0.08, 0.05]);
    put("wood", [OUTER, OUTER + 0.4], [-half, half - 0.7], [BAR - 0.05, BAR], GREY(1.25));
    for (let s = -half + 0.1; s < half - 0.7; s += 1.1)
      put("metal", [OUTER, OUTER + 0.34], about(s, 0.02), [BAR - 0.14, BAR - 0.05], GREY(0.9));
    put("metal", about(OUTER + 0.14, 0.02), [-half + 0.1, half - 0.8], [0.24, 0.28], GREY(1.1));
    till(k, half - 0.3);
    for (const [i, s] of stools(k.t.wide).entries()) {
      round(
        k,
        s,
        1.95,
        0,
        [
          [0.2, 0],
          [0.2, 0.02],
          [0.03, 0.05],
          [0.03, 0.42],
          [0.001, 0.42],
        ],
        DARK,
        10,
      );
      round(
        k,
        s,
        1.95,
        0.4,
        [
          [0.17, 0],
          [0.19, 0.03],
          [0.17, 0.075],
          [0.001, 0.08],
        ],
        ENAMEL,
        12,
      );
      if (i % 3 === 2) continue;
      round(
        k,
        s,
        OUTER + 0.2,
        BAR,
        [
          [0.07, 0],
          [0.12, 0.018],
          [0.001, 0.012],
        ],
        CREAM,
        12,
      );
      put("paint", about(OUTER + 0.2, 0.04), about(s - 0.02, 0.05), [BAR + 0.014, BAR + 0.06], tone(CRUST, 1.3));
      round(
        k,
        s + 0.18,
        OUTER + 0.24,
        BAR,
        [
          [0.03, 0],
          [0.038, 0.11],
          [0.001, 0.09],
        ],
        of([[0.8, 0.5, 0.1], [0.5, 0.1, 0.08], CASE] as Tint[], i),
        8,
      );
    }
  },
  /** A lamp of enamel that hangs from the roof, `size[1]` metres of cord over it. */
  enamel: (k) => {
    shade(k, 0, 0, 0, k.t.size[1] ?? 3);
  },
  /** A long cloth in three colours that hangs from a beam. */
  banner: ({ put, half, t }) => {
    const high = t.size[1] ?? 2.2,
      n = Math.abs(Math.round(t.at[0] * 3 + t.at[1])),
      inks: Tint[] = [
        [0.62, 0.05, 0.04],
        [0.05, 0.2, 0.4],
        [0.82, 0.5, 0.05],
        [0.08, 0.32, 0.16],
        [0.4, 0.1, 0.36],
      ];
    put("wood", about(0, 0.02), [-half - 0.06, half + 0.06], [high, high + 0.04], GREY(0.7));
    for (const [j, [a, b]] of (
      [
        [0, 0.24],
        [0.24, 0.72],
        [0.72, 1],
      ] as Range[]
    ).entries())
      put("paint", about(0, 0.006), [-half, half], [high * a, high * b], of(inks, n + j * 2));
    put("paint", about(0, 0.008), about(0, half * 0.45), about(high * 0.48, half * 0.45), CREAM);
  },
  /** Boxes of the day's goods on top of each other. */
  crates: (k) => {
    const what = Math.abs(Math.round(k.t.at[0] * 5 + k.t.at[1] * 3));
    for (const [left, ahead, up, n] of [
      [-0.28, 0, 0, 0],
      [0.28, 0.03, 0, 1],
      [-0.26, 0.02, 0.2, 2],
      [0.27, 0, 0.2, 3],
      [0.02, 0, 0.4, 4],
    ])
      crate(k, left, ahead, up, 0.52, 0.4, n > 1 ? plain(of(what % 2 ? FRUIT : ROOTS, n + what), 0.055)(k) : () => {});
  },
};
/** Where the stools of a bar stand along it. */
const stools = (wide: number): number[] => {
  const n = Math.floor((wide - 1) / 0.72);
  return Array.from({ length: n }, (_, k) => -wide / 2 + 0.5 + k * 0.72);
};
