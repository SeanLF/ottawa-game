import * as THREE from "three";
import { BASINS } from "./basins.ts";
import { CANTEEN } from "./canteen.ts";
import { Mason, type Side } from "./mason.ts";
import type { Point } from "./plan.ts";
import type { Spot, Tint } from "./shell.ts";

const FRONT = -Math.PI / 2,
  OAK: Tint = [0.5, 0.33, 0.19],
  WOOD: Tint = [0.33, 0.2, 0.11],
  PALE: Tint = [0.8, 0.75, 0.66],
  LINEN: Tint = [0.83, 0.78, 0.69],
  BRASS: Tint = [0.62, 0.42, 0.16],
  LIT: Tint = [1, 0.86, 0.62],
  DARK: Tint = [0.05, 0.048, 0.045];
const GLASS: Tint[] = [
    [0.72, 0.42, 0.16],
    [0.75, 0.5, 0.5],
    [0.36, 0.5, 0.62],
    [0.82, 0.74, 0.58],
    [0.42, 0.55, 0.42],
    [0.5, 0.22, 0.3],
  ],
  CLOTH: Tint[] = [
    [0.42, 0.12, 0.08],
    [0.1, 0.2, 0.32],
    [0.62, 0.42, 0.14],
    [0.2, 0.3, 0.2],
    [0.68, 0.6, 0.5],
    [0.4, 0.26, 0.36],
  ],
  GAY: Tint[] = [
    [0.75, 0.22, 0.14],
    [0.12, 0.4, 0.55],
    [0.85, 0.6, 0.14],
    [0.24, 0.48, 0.26],
    [0.8, 0.45, 0.4],
    [0.86, 0.82, 0.74],
  ],
  SHOE: Tint[] = [
    [0.16, 0.08, 0.04],
    [0.04, 0.04, 0.045],
    [0.45, 0.25, 0.12],
    [0.6, 0.55, 0.48],
    [0.4, 0.08, 0.07],
  ];
const pick = <T>(all: readonly T[], k: number): T => all[((k % all.length) + all.length) % all.length],
  tone = (t: Tint, k: number): Tint => [t[0] * k, t[1] * k, t[2] * k];
type Box = (ahead: Point, left: Point, up: Point, tint: Tint) => void;
export interface Tools {
  s: Mason;
  box: Box;
  at: (ahead: number, left: number) => Point;
  round: (ahead: number, left: number, foot: number, section: readonly Side[], tint: Tint, n?: number) => void;
}

const shirt = ({ box }: Tools, ahead: number, left: number, top: number, high: number, tint: Tint): void => {
  box([ahead - 0.2, ahead + 0.2], [left - 0.022, left + 0.022], [top - high, top], tint);
};
const lamp = ({ round }: Tools, ahead: number, left: number, foot: number, size = 1): void => {
  round(
    ahead,
    left,
    foot,
    [
      [0.07 * size, 0],
      [0.07 * size, 0.02],
      [0.018, 0.03],
      [0.018, 0.24 * size],
    ],
    BRASS,
    10,
  );
  round(
    ahead,
    left,
    foot + 0.24 * size,
    [
      [0.15 * size, 0],
      [0.1 * size, 0.2 * size],
      [0.001, 0.2 * size],
    ],
    LIT,
    14,
  );
};
const shoe = ({ box }: Tools, ahead: number, left: number, up: number, tint: Tint): void => {
  for (const e of [-0.055, 0.055]) {
    box([ahead - 0.13, ahead + 0.13], [left + e - 0.038, left + e + 0.038], [up, up + 0.025], DARK);
    box([ahead - 0.12, ahead + 0.11], [left + e - 0.034, left + e + 0.034], [up + 0.025, up + 0.065], tint);
    box([ahead - 0.12, ahead - 0.01], [left + e - 0.034, left + e + 0.034], [up + 0.065, up + 0.12], tint);
  }
};
const LINENS: Tint[] = [
  [0.72, 0.66, 0.56],
  [0.36, 0.4, 0.4],
  [0.5, 0.36, 0.26],
  [0.62, 0.6, 0.55],
  [0.26, 0.32, 0.38],
  [0.6, 0.46, 0.3],
];
const basket = (
  { box }: Tools,
  ahead: number,
  left: number,
  foot: number,
  deep: number,
  wide: number,
  high: number,
): void => {
  box([ahead - deep / 2, ahead + deep / 2], [left - wide / 2, left + wide / 2], [foot, foot + high], tone(OAK, 1.15));
  box(
    [ahead - deep / 2 - 0.012, ahead + deep / 2 + 0.012],
    [left - wide / 2 - 0.012, left + wide / 2 + 0.012],
    [foot + high * 0.8, foot + high],
    tone(OAK, 0.75),
  );
  box(
    [ahead - deep * 0.4, ahead + deep * 0.4],
    [left - wide * 0.4, left + wide * 0.4],
    [foot + high, foot + high + 0.03],
    pick(LINENS, Math.round((ahead + left) * 7) + 9),
  );
};
/** What lies on one board of a shelf: folded linen, vases, books or a basket. */
const goods = (t: Tools, k: number, ahead: number, left: number, foot: number): void => {
  const { box, round } = t;
  if (k % 4 === 0)
    for (const [j, q] of [-0.22, 0.02, 0.26].entries())
      for (let n = 0; n < 2 + ((k + j) % 3); n += 1)
        box(
          [ahead - 0.055 + (n % 2) * 0.006, ahead + 0.055],
          [left + q - 0.1, left + q + 0.1 - (n % 2) * 0.008],
          [foot + n * 0.036, foot + n * 0.036 + 0.031],
          pick(LINENS, k + j * 2 + n),
        );
  else if (k % 4 === 1)
    for (const [j, q] of [-0.26, 0.02, 0.27].entries()) {
      const s = 0.8 + ((k + j) % 3) * 0.22;
      round(
        ahead,
        left + q,
        foot,
        [
          [0.03, 0],
          [0.058 * s, 0.06 * s],
          [0.05 * s, 0.13 * s],
          [0.02, 0.18 * s],
          [0.028, 0.2 * s],
        ],
        pick(LINENS, k + j),
        6,
      );
    }
  else if (k % 4 === 2)
    for (let j = 0; j < 7; j += 1) {
      const q = -0.36 + j * 0.052 + (j > 3 ? 0.26 : 0);
      box(
        [ahead - 0.06, ahead + 0.05],
        [left + q, left + q + 0.043],
        [foot, foot + 0.2 + ((j * 5 + k) % 4) * 0.025],
        pick(j % 3 ? LINENS : CLOTH, j + k),
      );
    }
  else for (const q of [-0.22, 0.22]) basket(t, ahead, left + q, foot, 0.12, 0.34, 0.17);
};
/** Pieces for large shops that no model of ours has yet. Each one is a single shape, so it costs one draw call however many there are. */
const SHAPES: Record<string, (t: Tools) => void> = {
  ...CANTEEN,
  ...BASINS,
  perfume: ({ box }) => {
    box([-0.5, 0.5], [-0.7, 0.7], [0, 0.08], DARK);
    box([-0.54, 0.54], [-0.74, 0.74], [0.08, 0.78], PALE);
    for (const e of [-1, 1])
      for (const q of [-0.36, 0.36])
        box([e * 0.545 - 0.006, e * 0.545 + 0.006], [q - 0.3, q + 0.3], [0.16, 0.7], tone(OAK, 1.1));
    box([-0.55, 0.55], [-0.75, 0.75], [0.78, 0.82], tone(PALE, 1.12));
    box([-0.3, 0.3], [-0.66, 0.66], [0.82, 0.98], LIT);
    box([-0.13, 0.13], [-0.6, 0.6], [0.98, 1.16], LIT);
    box([-0.02, 0.02], [-0.5, 0.5], [1.16, 1.5], tone(BRASS, 0.8));
    for (const e of [-1, 1])
      box([e * 0.024 - 0.003, e * 0.024 + 0.003], [-0.46, 0.46], [1.2, 1.46], pick(GLASS, e + 2));
    for (const [ahead, up, half] of [
      [0.42, 0.82, 0.66],
      [0.21, 0.98, 0.6],
      [-0.42, 0.82, 0.66],
      [-0.21, 0.98, 0.6],
    ])
      for (let k = 0, q = -half; q <= half; q += 0.115, k += 1) {
        const high = 0.07 + ((k * 7) % 5) * 0.016,
          tint = pick(GLASS, Math.floor(k / 3) + (up > 0.9 ? 2 : 0));
        box([ahead - 0.024, ahead + 0.024], [q - 0.028, q + 0.028], [up, up + high], tint);
        box([ahead - 0.011, ahead + 0.011], [q - 0.011, q + 0.011], [up + high, up + high + 0.03], BRASS);
      }
  },
  luggage: ({ box }) => {
    box([-0.42, 0.42], [-0.92, 0.92], [0, 0.14], OAK);
    for (const [ahead, left, high, k] of [
      [-0.12, -0.66, 0.72, 0],
      [0.02, -0.16, 0.6, 1],
      [-0.14, 0.28, 0.76, 2],
      [0.06, 0.7, 0.52, 3],
    ] as const) {
      const half = high * 0.31,
        tint = pick(CLOTH, k * 2 + 1),
        foot = 0.19;
      box([ahead - 0.13, ahead + 0.13], [left - half, left + half], [foot, foot + high], tint);
      for (const q of [-0.6, -0.2, 0.2, 0.6])
        box(
          [ahead - 0.142, ahead + 0.142],
          [left + q * half - 0.018, left + q * half + 0.018],
          [foot + 0.03, foot + high - 0.03],
          tone(tint, 1.25),
        );
      for (const e of [-1, 1]) {
        box(
          [ahead - 0.09, ahead + 0.09],
          [left + e * (half - 0.05) - 0.03, left + e * (half - 0.05) + 0.03],
          [0.14, foot],
          DARK,
        );
        box(
          [ahead - 0.1, ahead - 0.085],
          [left + e * 0.09 - 0.01, left + e * 0.09 + 0.01],
          [foot + high, foot + high + 0.2],
          tone(PALE, 0.7),
        );
      }
      box([ahead - 0.11, ahead - 0.075], [left - 0.11, left + 0.11], [foot + high + 0.2, foot + high + 0.225], DARK);
    }
    box([-0.14, 0.14], [-0.92, -0.42], [0.92, 1.18], pick(CLOTH, 2));
    box([-0.02, 0.02], [-0.78, -0.56], [1.18, 1.25], DARK);
  },
  fitting: ({ s, box, at }) => {
    for (let k = 0; k <= 3; k += 1) box([-0.62, 0.6], [-1.5 + k * 0.98, -1.46 + k * 0.98 + 0.02], [0, 2.3], OAK);
    box([0.5, 0.62], [-1.5, 1.5], [2.12, 2.34], WOOD);
    box([-0.64, -0.58], [-1.5, 1.5], [0, 2.3], PALE);
    for (let k = 0; k < 3; k += 1) {
      const mid = -0.99 + k * 0.98,
        from = k === 1 ? mid + 0.2 : mid - 0.45,
        n = k === 1 ? 6 : 18,
        tint = tone(pick(CLOTH, 0), 1.2),
        line = Array.from(
          { length: n + 1 },
          (_, q): Point => at(0.55 + (q % 2 ? 0.035 : -0.035), from + ((mid + 0.45 - from) * q) / n),
        );
      s.sheet(
        [0.1, 2.12].map((z) => line.map(([x, y]): Spot => [x, y, z])),
        tint,
      );
      if (k === 1) {
        box([-0.57, -0.56], [mid - 0.28, mid + 0.28], [0.35, 1.95], [0.62, 0.7, 0.74]);
        box([-0.5, -0.1], [mid - 0.42, mid - 0.05], [0.38, 0.45], WOOD);
      }
    }
  },
  mirror: ({ s, box, at }) => {
    box([-0.02, 0.03], [-0.42, 0.42], [0.04, 1.92], WOOD);
    const [a, b] = [at(0.034, 0.36), at(0.034, -0.36)];
    s.quad(
      [
        [a[0], a[1], 0.12],
        [b[0], b[1], 0.12],
        [b[0], b[1], 1.84],
        [a[0], a[1], 1.84],
      ],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      [0.72, 0.8, 0.84],
      [0.62, 0.78, 1.12, 0.95],
    );
    for (const e of [-1, 1]) box([-0.2, 0.2], [e * 0.36 - 0.025, e * 0.36 + 0.025], [0, 0.05], WOOD);
  },
  bed_home: (t) => {
    const { box } = t;
    box([-0.98, 0.98], [-0.68, 0.68], [0.08, 0.3], WOOD);
    box([-1.04, -0.96], [-0.74, 0.74], [0, 1.15], WOOD);
    box([-0.95, 0.95], [-0.66, 0.66], [0.3, 0.5], LINEN);
    box([-0.42, 0.98], [-0.71, 0.71], [0.34, 0.56], pick(CLOTH, 1));
    box([0.28, 0.72], [-0.72, 0.72], [0.36, 0.585], pick(CLOTH, 2));
    for (const q of [-0.33, 0.33]) {
      box([-0.92, -0.62], [q - 0.28, q + 0.28], [0.5, 0.64], [0.88, 0.85, 0.8]);
      box([-0.68, -0.54], [q - 0.2, q + 0.2], [0.54, 0.8], pick(CLOTH, q > 0 ? 0 : 3));
    }
    box([-1, -0.64], [0.78, 1.02], [0, 0.5], OAK);
    lamp(t, -0.82, 0.9, 0.5, 0.8);
  },
  table_home: (t) => {
    const { box, round } = t;
    box([-0.48, 0.48], [-0.9, 0.9], [0.7, 0.75], OAK);
    for (const e of [-1, 1])
      for (const f of [-1, 1])
        box([e * 0.42 - 0.03, e * 0.42 + 0.03], [f * 0.84 - 0.03, f * 0.84 + 0.03], [0, 0.7], WOOD);
    box([-0.17, 0.17], [-0.88, 0.88], [0.75, 0.754], pick(CLOTH, 4));
    box([-0.4, 0.4], [-0.8, 0.8], [0.2, 0.24], OAK);
    for (const q of [-0.55, 0, 0.55]) {
      for (const e of [-1, 1]) {
        round(
          e * 0.32,
          q,
          0.75,
          [
            [0.08, 0],
            [0.125, 0.018],
            [0.001, 0.012],
          ],
          q ? [0.86, 0.84, 0.8] : pick(GLASS, 2),
          14,
        );
        round(
          e * 0.32,
          q + 0.19,
          0.75,
          [
            [0.03, 0],
            [0.036, 0.1],
          ],
          pick(GLASS, 3),
          8,
        );
      }
      basket(t, 0, q, 0.24, 0.5, 0.42, 0.2 + Math.abs(q) * 0.12);
    }
    round(
      0,
      -0.2,
      0.75,
      [
        [0.05, 0],
        [0.085, 0.09],
        [0.04, 0.2],
        [0.05, 0.23],
      ],
      pick(CLOTH, 3),
      12,
    );
    for (let k = 0; k < 5; k += 1)
      round(
        Math.sin(k * 2.4) * 0.07,
        -0.2 + Math.cos(k * 2.4) * 0.07,
        1.02 + (k % 3) * 0.05,
        [
          [0.001, 0],
          [0.045, 0.03],
          [0.001, 0.07],
        ],
        pick(GAY, k),
        7,
      );
    lamp(t, 0, 0.3, 0.75, 1.1);
  },
  kids: (t) => {
    const { box, round } = t;
    box([-0.32, 0.32], [-0.75, 0.75], [0, 0.1], [0.72, 0.52, 0.32]);
    for (const e of [-1, 1]) {
      box([-0.28, 0.28], [e * 0.72 - 0.025, e * 0.72 + 0.025], [0.1, 1.05], [0.72, 0.52, 0.32]);
      box([-0.02, 0.02], [e * 0.36 - 0.38, e * 0.36 + 0.38], [1.05, 1.09], [0.72, 0.52, 0.32]);
    }
    for (let k = 0; k < 12; k += 1)
      shirt(t, 0, -0.62 + k * 0.113, 1.03, 0.36 + (k % 3) * 0.04, pick(GAY, k * 5 + Math.floor(k / 3)));
    for (const [ahead, left, up, k] of [
      [0.1, -0.5, 0.1, 0],
      [0.12, -0.26, 0.1, 1],
      [0.1, -0.38, 0.29, 2],
      [-0.12, 0.42, 0.1, 3],
      [0.14, 0.12, 0.1, 4],
    ] as const)
      box([ahead - 0.09, ahead + 0.09], [left - 0.09, left + 0.09], [up, up + 0.18], pick(GAY, k));
    round(
      0.14,
      0.5,
      0.1,
      [
        [0.001, 0],
        [0.08, 0.03],
        [0.11, 0.11],
        [0.08, 0.19],
        [0.001, 0.22],
      ],
      pick(GAY, 0),
      12,
    );
  },
  shoe_table: (t) => {
    const { box } = t;
    box([-0.42, 0.42], [-0.82, 0.82], [0.46, 0.5], OAK);
    box([-0.2, 0.2], [-0.7, 0.7], [0.74, 0.78], OAK);
    for (const e of [-1, 1]) {
      box([-0.38, 0.38], [e * 0.76 - 0.025, e * 0.76 + 0.025], [0, 0.46], WOOD);
      box([-0.17, 0.17], [e * 0.6 - 0.02, e * 0.6 + 0.02], [0.5, 0.74], WOOD);
    }
    for (let k = 0; k < 4; k += 1) {
      shoe(t, 0.29, -0.6 + k * 0.4, 0.5, pick(SHOE, k));
      shoe(t, 0.02, -0.51 + k * 0.34, 0.78, pick(SHOE, k + 2));
    }
    for (let k = 0; k < 6; k += 1)
      box([-0.3, 0.3], [-0.66 + k * 0.23, -0.47 + k * 0.23], [0.02, 0.14 + (k % 3) * 0.12], tone(pick(CLOTH, k), 1.1));
  },
  gable: (t) => {
    const { box } = t;
    box([-0.2, 0.2], [-1.05, 1.05], [0, 0.12], WOOD);
    box([-0.05, 0.05], [-1.05, 1.05], [0.12, 2.3], tone(OAK, 0.85));
    box([-0.2, 0.2], [-1.05, 1.05], [2.3, 2.38], WOOD);
    for (const e of [-1, 1]) {
      box([e * 0.17 - 0.02, e * 0.17 + 0.02], [-1.04, 1.04], [2.285, 2.3], LIT);
      for (const q of [-1.02, 0, 1.02])
        box([e * 0.12 - 0.07, e * 0.12 + 0.07], [q - 0.022, q + 0.022], [0.12, 2.3], WOOD);
      for (const [side, more] of [
        [-1, 0],
        [1, 2],
      ] as const)
        for (const [k, up] of [0.5, 0.95, 1.4, 1.85].entries()) {
          box([e * 0.125 - 0.075, e * 0.125 + 0.075], [side * 0.51 - 0.48, side * 0.51 + 0.48], [up - 0.03, up], OAK);
          goods(t, k * 3 + more + (e > 0 ? 1 : 0), e * 0.125, side * 0.51, up);
        }
    }
  },
  /** A cook's table: boards, bowls and pots on it, boxes under it. */
  prep: (t) => {
    const { box, round } = t;
    box([-0.42, 0.42], [-0.9, 0.9], [0.86, 0.91], [0.6, 0.58, 0.54]);
    for (const e of [-1, 1])
      for (const f of [-1, 1])
        box([e * 0.37 - 0.03, e * 0.37 + 0.03], [f * 0.84 - 0.03, f * 0.84 + 0.03], [0, 0.86], tone(PALE, 0.55));
    box([-0.38, 0.38], [-0.84, 0.84], [0.22, 0.25], tone(PALE, 0.6));
    for (let k = 0; k < 5; k += 1)
      box(
        [-0.28, 0.28],
        [-0.78 + k * 0.32, -0.52 + k * 0.32],
        [0.25, 0.45 + (k % 3) * 0.08],
        k % 2 ? OAK : tone(PALE, 0.8),
      );
    for (const q of [-0.5, 0.35]) {
      box([-0.2, 0.2], [q - 0.24, q + 0.24], [0.91, 0.935], OAK);
      for (let k = 0; k < 5; k += 1)
        round(
          -0.1 + (k % 2) * 0.16,
          q - 0.16 + k * 0.08,
          0.935,
          [
            [0.001, 0],
            [0.036, 0.025],
            [0.001, 0.06],
          ],
          pick(GAY, k * 2 + (q > 0 ? 1 : 0)),
          7,
        );
    }
    round(
      0.2,
      -0.05,
      0.91,
      [
        [0.08, 0],
        [0.15, 0.09],
        [0.001, 0.07],
      ],
      PALE,
      14,
    );
    round(
      -0.16,
      0.72,
      0.91,
      [
        [0.13, 0],
        [0.13, 0.19],
        [0.14, 0.2],
        [0.001, 0.2],
      ],
      tone(PALE, 0.5),
      14,
    );
    round(
      0.2,
      0.74,
      0.91,
      [
        [0.1, 0],
        [0.1, 0.13],
        [0.001, 0.13],
      ],
      tone(BRASS, 0.8),
      12,
    );
  },
  /** A length of a bar with two stools before it, its front to the guests. */
  bar: ({ box, round }) => {
    box([-0.3, 0.22], [-0.9, 0.9], [0, 0.1], DARK);
    box([-0.3, 0.26], [-0.9, 0.9], [0.1, 1.04], WOOD);
    for (const q of [-0.6, 0, 0.6]) box([0.26, 0.285], [q - 0.26, q + 0.26], [0.22, 0.94], tone(WOOD, 1.45));
    box([-0.36, 0.38], [-0.9, 0.9], [1.04, 1.1], tone(OAK, 0.95));
    box([0.33, 0.36], [-0.88, 0.88], [0.2, 0.23], BRASS);
    round(
      -0.12,
      0.5,
      1.1,
      [
        [0.05, 0],
        [0.05, 0.02],
        [0.02, 0.04],
        [0.02, 0.3],
        [0.03, 0.31],
        [0.001, 0.34],
      ],
      BRASS,
      10,
    );
    box([-0.12, 0.02], [0.485, 0.515], [1.34, 1.37], BRASS);
    for (const [k, q] of [-0.62, -0.2, 0.14].entries())
      round(
        0.12 - (k % 2) * 0.2,
        q,
        1.1,
        [
          [0.028, 0],
          [0.036, 0.13],
          [0.03, 0.13],
          [0.001, 0.1],
        ],
        k % 2 ? GLASS[0] : GLASS[3],
        10,
      );
    for (const q of [-0.45, 0.45]) {
      round(
        0.72,
        q,
        0,
        [
          [0.2, 0],
          [0.2, 0.02],
          [0.025, 0.04],
          [0.025, 0.7],
          [0.001, 0.7],
        ],
        DARK,
        14,
      );
      round(
        0.72,
        q,
        0.7,
        [
          [0.17, 0],
          [0.19, 0.03],
          [0.17, 0.07],
          [0.001, 0.075],
        ],
        pick(CLOTH, 0),
        16,
      );
      round(
        0.72,
        q,
        0.26,
        [
          [0.13, 0],
          [0.13, 0.02],
          [0.1, 0.02],
          [0.1, 0],
        ],
        BRASS,
        14,
      );
    }
  },
  /** Shelves of bottles before a mirror. */
  bottles: ({ s, box, at, round }) => {
    box([-0.2, 0.2], [-0.6, 0.6], [0, 0.92], WOOD);
    box([-0.2, 0.23], [-0.6, 0.6], [0.92, 0.96], tone(OAK, 0.95));
    for (const e of [-1, 1]) {
      box([-0.2, 0.06], [e * 0.58 - 0.02, e * 0.58 + 0.02], [0.96, 2.3], WOOD);
      box([0.2, 0.215], [e * 0.29 - 0.25, e * 0.29 + 0.25], [0.12, 0.84], tone(WOOD, 1.45));
    }
    box([-0.2, 0.1], [-0.6, 0.6], [2.26, 2.34], WOOD);
    const [a, b] = [at(-0.17, 0.56), at(-0.17, -0.56)];
    s.quad(
      [
        [a[0], a[1], 0.96],
        [b[0], b[1], 0.96],
        [b[0], b[1], 2.26],
        [a[0], a[1], 2.26],
      ],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      [0.6, 0.52, 0.42],
      [0.7, 0.7, 1.1, 1.1],
    );
    for (const [j, up] of [0.96, 1.4, 1.84].entries()) {
      if (j) {
        box([-0.18, 0.05], [-0.56, 0.56], [up - 0.03, up], OAK);
        box([0.03, 0.045], [-0.56, 0.56], [up - 0.045, up - 0.03], LIT);
      }
      for (let k = 0; k < 9; k += 1) {
        const high = 0.2 + ((k * 5 + j * 3) % 4) * 0.025;
        round(
          -0.05 + (k % 2) * 0.03,
          -0.49 + k * 0.122,
          up,
          [
            [0.036, 0],
            [0.036, high * 0.62],
            [0.013, high * 0.78],
            [0.013, high],
            [0.001, high],
          ],
          pick(GLASS, k * 3 + j * 2),
          7,
        );
      }
    }
  },
  /** A place at a hairdresser's: a mirror over a shelf, and a chair that looks at it. */
  salon: ({ s, box, at, round }) => {
    box([-0.72, -0.68], [-0.62, 0.62], [0, 2.2], tone(PALE, 1.05));
    const [a, b] = [at(-0.665, 0.42), at(-0.665, -0.42)];
    s.quad(
      [
        [a[0], a[1], 0.98],
        [b[0], b[1], 0.98],
        [b[0], b[1], 2],
        [a[0], a[1], 2],
      ],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      [0.72, 0.8, 0.84],
      [0.75, 0.85, 1.15, 1],
    );
    for (const e of [-1, 1]) box([-0.68, -0.64], [e * 0.47 - 0.025, e * 0.47 + 0.025], [0.98, 2], LIT);
    box([-0.68, -0.4], [-0.6, 0.6], [0.8, 0.85], OAK);
    box([-0.66, -0.42], [-0.56, 0.56], [0.56, 0.8], WOOD);
    for (let k = 0; k < 5; k += 1)
      round(
        -0.56 + (k % 2) * 0.06,
        -0.48 + k * 0.09,
        0.85,
        [
          [0.03, 0],
          [0.03, 0.11],
          [0.012, 0.14],
          [0.012, 0.18],
          [0.001, 0.18],
        ],
        pick(GLASS, k + 2),
        8,
      );
    round(
      0.32,
      0,
      0,
      [
        [0.26, 0],
        [0.26, 0.03],
        [0.05, 0.06],
        [0.05, 0.4],
        [0.001, 0.4],
      ],
      tone(PALE, 0.55),
      18,
    );
    box([0.06, 0.58], [-0.25, 0.25], [0.4, 0.5], DARK);
    box([0.52, 0.62], [-0.24, 0.24], [0.5, 1.06], DARK);
    for (const e of [-1, 1]) box([0.1, 0.54], [e * 0.29 - 0.035, e * 0.29 + 0.035], [0.62, 0.68], WOOD);
    box([-0.16, 0.02], [-0.18, 0.18], [0.16, 0.19], tone(PALE, 0.55));
  },
  /** A tall print: a red sun over dark hills. */
  poster: ({ s, box, at }) => {
    const disc = (out: number, b: number, up: number, r: number, c: Tint): void => {
      const p = (k: number): Spot => {
          const a = (Math.PI * 2 * k) / 20,
            [x, y] = at(out, b + r * Math.cos(a));
          return [x, y, up + r * Math.sin(a)];
        },
        [mx, my] = at(out, b);
      for (let k = 0; k < 20; k += 1)
        s.quad(
          [[mx, my, up], p(k + 1), p(k), p(k)],
          [
            [0, 0],
            [0, 0],
            [0, 0],
            [0, 0],
          ],
          c,
        );
    };
    box([-0.03, 0.015], [-0.44, 0.44], [0, 1.18], DARK);
    box([0.012, 0.018], [-0.41, 0.41], [0.03, 1.15], [0.8, 0.72, 0.56]);
    disc(0.021, 0.06, 0.74, 0.24, [0.62, 0.13, 0.06]);
    box([0.02, 0.024], [-0.41, 0.41], [0.03, 0.36], [0.07, 0.13, 0.12]);
    box([0.02, 0.026], [-0.41, 0.1], [0.36, 0.47], [0.1, 0.19, 0.17]);
    box([0.02, 0.028], [-0.41, 0.41], [0.13, 0.16], [0.7, 0.5, 0.24]);
  },
  /** The menu on a black board, too far away to read. */
  chalk: ({ box }) => {
    box([-0.03, 0.02], [-0.95, 0.95], [0, 0.56], OAK);
    box([0.018, 0.024], [-0.91, 0.91], [0.04, 0.52], [0.03, 0.035, 0.034]);
    for (const [j, b] of [-0.6, 0, 0.6].entries()) {
      box([0.022, 0.026], [b - 0.17, b + 0.17], [0.42, 0.45], [0.82, 0.6, 0.3]);
      for (let k = 0; k < 4; k += 1) {
        const w = 0.1 + ((k * 3 + j * 2) % 4) * 0.02;
        box([0.022, 0.026], [b - 0.23, b - 0.23 + w * 2], [0.33 - k * 0.08, 0.345 - k * 0.08], [0.66, 0.65, 0.6]);
        box([0.022, 0.026], [b + 0.17, b + 0.23], [0.33 - k * 0.08, 0.345 - k * 0.08], [0.66, 0.65, 0.6]);
      }
    }
  },
  /** A painting on the wall: hills, water and a low sun. */
  picture: ({ box }) => {
    box([-0.03, 0.02], [-0.72, 0.72], [1.02, 2.02], WOOD);
    box([0.018, 0.024], [-0.66, 0.66], [1.08, 1.96], [0.86, 0.72, 0.5]);
    box([0.022, 0.027], [-0.66, 0.66], [1.62, 1.96], [0.62, 0.72, 0.74]);
    box([0.024, 0.029], [-0.66, 0.1], [1.4, 1.68], [0.3, 0.4, 0.4]);
    box([0.025, 0.03], [-0.2, 0.66], [1.4, 1.58], [0.2, 0.32, 0.26]);
    box([0.026, 0.031], [-0.66, 0.66], [1.22, 1.42], [0.36, 0.5, 0.55]);
    box([0.027, 0.032], [0.28, 0.44], [1.24, 1.4], [0.9, 0.62, 0.3]);
    box([0.028, 0.033], [-0.66, 0.66], [1.08, 1.24], [0.46, 0.26, 0.12]);
  },
  podium: ({ round }) => {
    round(
      0,
      0,
      0,
      [
        [1.2, 0],
        [1.2, 0.04],
      ],
      DARK,
      36,
    );
    round(
      0,
      0,
      0,
      [
        [1.22, 0.04],
        [1.22, 0.06],
      ],
      LIT,
      36,
    );
    round(
      0,
      0,
      0,
      [
        [1.25, 0.06],
        [1.25, 0.18],
        [0.001, 0.18],
      ],
      OAK,
      36,
    );
  },
};
export const MADE = "made:";
let paint: THREE.MeshStandardMaterial | null = null;
/** One piece, standing at the origin like a model from a file, with its front to the south. */
export const pieceOf = (id: string): Mason => {
  const s = new Mason(),
    at = (ahead: number, left: number): Point => [left, -ahead];
  SHAPES[id]({
    s,
    at,
    box: (ahead, left, up, tint) => s.block([0, 0], FRONT, ahead, left, up, tint),
    round: (ahead, left, foot, section, tint, n = 16) => s.turned(at(ahead, left), foot, section, tint, n),
  });
  return s;
};
export const shapeOf = (id: string): THREE.BufferGeometry => pieceOf(id).geometry();
export const made = (id: string): THREE.Group => {
  paint ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide });
  return new THREE.Group().add(new THREE.Mesh(shapeOf(id), paint));
};
export const names = Object.keys(SHAPES);
