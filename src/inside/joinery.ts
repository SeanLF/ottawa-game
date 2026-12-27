import type { Kit, Laid, Stuff } from "./fittings.ts";
import type { Point, Segment } from "./plan.ts";
import type { Spot, Tint } from "./shell.ts";

/** What a piece is drawn with: its own directions are metres to its front and to its left. */
export interface Tools {
  kit: Kit;
  t: Laid;
  z: number;
  half: number;
  put: (stuff: Stuff, ahead: Point, left: Point, up: Point, tint?: Tint) => void;
  line: (ahead: number, half: number) => Segment;
  spot: (left: number, ahead: number) => Point;
  chair: (ahead: number, scale?: number, left?: number) => void;
  leaf: (x: number, y: number, size: number) => Point[];
}
const GREY = (v: number): Tint => [v, v, v],
  DARK: Tint = [0.022, 0.021, 0.022],
  PAPER: Tint = [0.8, 0.79, 0.75],
  GOWN: Tint = [0.011, 0.011, 0.013],
  SASH: Tint = [0.45, 0.01, 0.02],
  SCARLET: Tint = [0.42, 0.012, 0.02],
  FUR: Tint = [0.74, 0.72, 0.67];
const HIGH = 0.85,
  OVER = 0.65;

/** How far the cloth of a gown stands out from its smooth form, as a share of it: nothing at the yoke, folds that deepen to the lap, never inwards, so that no clothes show through. */
const FOLDS = 9,
  YOKE = 1.08,
  FULL = 0.76,
  PLEAT = 0.12,
  /** How much of the light is lost at the bottom of a fold. */ DIM = 0.72,
  /** Where the arm lies against the chest, and half the width of that crease, in radians from the front. */ ARM = 0.87,
  CREASE = 0.3;
const deepens = (up: number): number => Math.max(0, Math.min(1, (YOKE - up) / (YOKE - FULL))),
  crest = (turn: number): number => {
    const a = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
    return Math.min(1, Math.abs(a - ARM) / CREASE) * (0.72 - 0.28 * Math.cos(FOLDS * turn));
  },
  fold = (turn: number, up: number): number => PLEAT * deepens(up) * crest(turn);
/** A gown over somebody who sits: rings from the lap up to the neck, wider from side to side than from front to back. */
const gown = ({ kit, spot, t, z: foot, put }: Tools, cloth: Tint, sash: boolean, fur: boolean): void => {
  const z = foot + (t.size[1] ?? 0),
    rings = [
      [0.4, 0.38, 0.3, 0.06],
      [0.58, 0.38, 0.26, 0.04],
      [0.76, 0.37, 0.215, 0.01],
      [0.92, 0.36, 0.195, 0],
      [1.02, 0.335, 0.185, -0.01],
      [1.09, 0.265, 0.155, -0.01],
      [1.13, 0.15, 0.115, 0],
      [1.155, 0.095, 0.09, 0.01],
    ],
    n = FOLDS * 4,
    side = (up: number, over = 0) => {
      let k = 1;
      while (k < rings.length - 1 && rings[k][0] < up) k += 1;
      const [a, b] = [rings[k - 1], rings[k]],
        s = Math.max(0, Math.min(1, (up - a[0]) / (b[0] - a[0]))),
        mix = (q: number): number => a[q] + (b[q] - a[q]) * s;
      return (turn: number): Spot => {
        const wide = over ? 1 + over + PLEAT * deepens(up) : 1 + fold(turn, up),
          [x, y] = spot(Math.sin(turn) * mix(1) * wide, mix(3) + Math.cos(turn) * mix(2) * wide);
        return [x, y, z + up];
      };
    };
  kit.paint.sheet(
    rings.map(([up]) => Array.from({ length: n }, (_, k) => side(up)((2 * Math.PI * k) / n))),
    (j, k) => {
      const lit = 1 - DIM * deepens(rings[j][0]) * (1 - crest((2 * Math.PI * k) / n));
      return cloth.map((v) => v * lit) as Tint;
    },
    undefined,
    true,
  );
  const lap = [
    [0.16, 0.6],
    [0.36, 0.61],
    [0.52, 0.57],
    [0.6, 0.44],
    [0.6, 0.16],
  ];
  kit.paint.sheet(
    lap.map(([ahead, up]) =>
      [
        [-0.33, 0.14],
        [-0.26, 0],
        [-0.13, 0],
        [-0.05, 0.05],
        [0.05, 0.05],
        [0.13, 0],
        [0.26, 0],
        [0.33, 0.14],
      ].map(([left, sag]): Spot => {
        const [x, y] = spot(left, ahead);
        return [x, y, z + up - (up > 0.2 ? sag : 0)];
      }),
    ),
    cloth,
  );
  const band = (from: [number, number], to: [number, number], wide: number, tint: Tint): void => {
    kit.paint.sheet(
      Array.from({ length: 9 }, (_, k) => {
        const s = k / 8,
          turn = from[0] + (to[0] - from[0]) * s,
          up = from[1] + (to[1] - from[1]) * s;
        return [-1, 1].map((e) => side(Math.max(0.41, Math.min(1.15, up)), 0.05)(turn + e * wide));
      }),
      tint,
    );
  };
  if (sash) band([0.75, 1.01], [-0.75, 0.5], 0.17, SASH);
  if (fur) for (const e of [-1, 1]) band([e * 0.2, 1.13], [e * 0.2, 0.42], 0.13, FUR);
  for (const e of [-1, 1])
    put("paint", [0.175, 0.195], [e * 0.024 - 0.02, e * 0.024 + 0.02], [0.93, 1.1], [0.9, 0.9, 0.88]);
};
const stall = ({ put, half }: Tools): void => {
  put("wood", [0.58, 0.65], [-half, half], [0, 0.98]);
  for (const s of [-1, 1]) {
    put("wood", [-0.65, 0.65], [s * half - 0.035, s * half + 0.035], [0, 0.98]);
    put("wood", [-0.68, 0.7], [s * half - 0.07, s * half + 0.07], [0.98, 1.04], GREY(0.78));
    put("wood", [-0.69, -0.59], [s * half - 0.06, s * half + 0.06], [0, 1.08], GREY(0.8));
  }
  put("wood", [0.54, 0.7], [-half - 0.05, half + 0.05], [0.98, 1.04], GREY(0.78));
  for (const q of [-0.5, 0.5])
    put("wood", [0.65, 0.675], [q * half - half * 0.4, q * half + half * 0.4], [0.16, 0.86], GREY(1.12));
};
/** How high the two rows of a gallery lie over its floor. */
const LOFT = [0.25, 0.7] as const;
/** Where the two benches of a jury stand, before the middle of its box and behind it. */
const JURY = [0.12, -0.83] as const;
const RED: Tint = [1, 1, 1],
  UP = 0.45,
  TOP = 1.16;
/** An outline with its two upper corners cut off. */
const cut = (half: number, low: number, high: number, off: number, mid: number): Point[] => [
  [mid - half, low],
  [mid + half, low],
  [mid + half, high - off],
  [mid + half - off, high],
  [mid - half + off, high],
  [mid - half, high - off],
];
/** The furniture of a courtroom. */
export const JOINERY: Record<string, (k: Tools) => void> = {
  podium: ({ put, half, t }) => {
    const DAIS = t.size[1] ?? HIGH,
      DESK = DAIS + OVER,
      front = t.deep / 2,
      n = Math.max(2, Math.round(t.wide / 1.05)),
      each = t.wide / n;
    put("wood", [-front, front - 0.3], [-half, half], [0, DAIS], GREY(0.8));
    put("wood", [front - 0.35, front - 0.2], [-half, half], [0, DESK]);
    put("wood", [front - 0.46, front - 0.1], [-half - 0.05, half + 0.05], [DESK, DESK + 0.06], GREY(0.78));
    put("wood", [front - 0.21, front - 0.12], [-half, half], [0, 0.16], GREY(0.6));
    for (let k = 0; k < n; k += 1)
      put(
        "wood",
        [front - 0.2, front - 0.165],
        [-half + each * (k + 0.1), -half + each * (k + 0.9)],
        [0.3, DESK - 0.14],
        GREY(1.14),
      );
    put("wood", [front - 1.05, front - 0.35], [-half, half], [DESK - 0.03, DESK + 0.02], GREY(0.95));
    for (const s of [-1, 1]) {
      put("wood", [front - 1.15, front - 0.2], [s * half - 0.07, s * half + 0.07], [0, DESK]);
      put("wood", [-0.75, 0.05], [s * (half + 0.18) - 0.18, s * (half + 0.18) + 0.18], [0, 0.42], GREY(0.75));
    }
    put("paint", [front - 0.85, front - 0.56], [-0.13, 0.09], [DESK + 0.02, DESK + 0.035], PAPER);
    if (t.size[2]) {
      for (const s of [-1, 1])
        put("wood", [front - 0.2, front - 0.1], [s * half - 0.12, s * half + 0.12], [0, DESK + 0.12], GREY(0.7));
      put("paint", [front - 0.75, front - 0.55], [0.7, 0.98], [DESK + 0.02, DESK + 0.1], [0.12, 0.03, 0.02]);
      put("metal", [front - 0.7, front - 0.6], [-0.6, -0.5], [DESK + 0.02, DESK + 0.09], GREY(0.5));
      return;
    }
    put("paint", [front - 0.62, front - 0.58], [0.7, 1.15], [DESK + 0.1, DESK + 0.38], DARK);
    put("paint", [front - 0.7, front - 0.5], [0.86, 1], [DESK + 0.02, DESK + 0.1], DARK);
  },
  throne_black: ({ put }) => {
    put("paint", [-0.28, 0.24], [-0.29, 0.29], [0.38, 0.49], DARK);
    put("paint", [-0.38, -0.27], [-0.3, 0.3], [0.5, 1.42], GREY(0.03));
    for (const s of [-1, 1]) put("paint", [-0.26, 0.16], [s * 0.33 - 0.04, s * 0.33 + 0.04], [0.62, 0.68], DARK);
    put("metal", [-0.05, 0.05], [-0.05, 0.05], [0.06, 0.38], GREY(0.5));
    put("metal", [-0.28, 0.28], [-0.03, 0.03], [0, 0.06], GREY(0.5));
    put("metal", [-0.03, 0.03], [-0.28, 0.28], [0, 0.06], GREY(0.5));
  },
  bureau: ({ put, half, chair, t }) => {
    put("wood", [-0.38, 0.4], [-half, half], [0.72, 0.77], GREY(1.05));
    put("wood", [0.3, 0.34], [-half + 0.05, half - 0.05], [0.1, 0.72], GREY(0.92));
    for (const s of [-1, 1])
      put("wood", [-0.32, 0.34], [s * (half - 0.05) - 0.03, s * (half - 0.05) + 0.03], [0, 0.72], GREY(0.8));
    for (const s of [-1, 1]) {
      chair(-0.8, 1, s * half * 0.5);
      put("paint", [-0.24, 0.05], [s * half * 0.5 - 0.11, s * half * 0.5 + 0.11], [0.77, 0.785], PAPER);
    }
    if (t.size[1]) {
      put("cloth", [-0.3, 0.32], [-half + 0.08, half - 0.08], [0.768, 0.776], GREY(0.8));
      put("metal", [0.1, 0.2], [-0.05, 0.05], [0.77, 0.84], GREY(0.5));
      for (const [a, b, up] of [
        [-0.42, -0.14, 0.05],
        [-0.4, -0.16, 0.09],
      ])
        put("paint", [0, 0.2], [a, b], [0.776 + up - 0.05, 0.776 + up], [0.1, 0.035, 0.02]);
      return;
    }
    put("paint", [0.12, 0.16], [-0.24, 0.24], [0.86, 1.16], DARK);
    put("paint", [0.06, 0.2], [-0.07, 0.07], [0.77, 0.86], DARK);
  },
  pew: ({ put, half, t }) => {
    if (t.size[1])
      for (const q of [-2, 0, 2])
        put("cloth", [-0.2, 0.24], [((q - 0.97) * half) / 3, ((q + 0.97) * half) / 3], [0.46, 0.52]);
    put("wood", [-0.22, 0.24], [-half, half], [0.41, 0.46], GREY(1.05));
    put("wood", [-0.3, -0.24], [-half, half], [0.46, 0.92]);
    put("wood", [-0.33, -0.21], [-half, half], [0.92, 0.97], GREY(0.8));
    for (const q of [-half, -half / 3, half / 3, half]) {
      put("wood", [-0.3, 0.2], [q - 0.035, q + 0.035], [0, 0.41], GREY(0.8));
      if (Math.abs(q) === half) put("wood", [-0.3, 0.24], [q - 0.04, q + 0.04], [0.41, 0.68], GREY(0.85));
    }
  },
  dock: stall,
  witness: (k) => {
    stall(k);
    k.chair(-0.12);
  },
  armchair: ({ chair }) => {
    chair(0);
  },
  robe: (k) => {
    gown(k, GOWN, false, false);
  },
  robe_sash: (k) => {
    gown(k, GOWN, true, false);
  },
  robe_red: (k) => {
    gown(k, SCARLET, false, true);
  },
  /** A field of panels on a wall. */
  panel: ({ put, half, t }) => {
    const high = t.size[1] ?? 3,
      n = Math.max(1, Math.round(t.wide / 1.1)),
      each = t.wide / n;
    put("wood", [0, 0.05], [-half, half], [0, high], GREY(0.82));
    for (let k = 0; k < n; k += 1)
      for (const [a, b] of [
        [0.12, high * 0.3],
        [high * 0.33, high - 0.14],
      ])
        put("wood", [0.05, 0.085], [-half + each * (k + 0.07), -half + each * (k + 0.93)], [a, b], GREY(1.1));
    put("wood", [0, 0.16], [-half - 0.05, half + 0.05], [high, high + 0.1], GREY(0.75));
  },
  leaf: ({ kit, line, leaf, half, t, z }) => {
    kit.metal.face(line(0.02, half), z + (t.size[1] ?? 3), leaf(half, 0, t.wide), [], GREY(1.7), 0.04);
  },
  tv: ({ put, half, t }) => {
    const up = t.size[1] ?? 2.2,
      high = t.wide * 0.56;
    put("paint", [0.04, 0.1], [-half, half], [up, up + high], DARK);
    put("paint", [0, 0.05], [-0.15, 0.15], [up + high * 0.3, up + high * 0.7], DARK);
    put("glow", [0.1, 0.104], [-half + 0.04, half - 0.04], [up + 0.04, up + high - 0.04], [0.05, 0.075, 0.09]);
  },
  /** A judge who is only a picture: shoulders, a head and two white tabs in light on a dark sheet. */
  face: ({ kit, line, put, half, t, z }) => {
    const up = t.size[1] ?? 1.2,
      high = t.size[2] ?? 2.6,
      wide = t.wide,
      at = (list: Point[]): Point[] => list.map(([x, y]) => [half + x * high, y * high]),
      oval = (y: number, a: number, b: number): Point[] =>
        Array.from({ length: 28 }, (_, k) => [a * Math.cos((k * Math.PI) / 14), y + b * Math.sin((k * Math.PI) / 14)]),
      row = line(0.08, half);
    put("paint", [0, 0.07], [-half - 0.06, half + 0.06], [up - 0.06, up + high + 0.06], DARK);
    kit.glow.face(
      row,
      z + up,
      [
        [0, 0],
        [wide, 0],
        [wide, high],
        [0, high],
      ],
      [],
      [0.02, 0.05, 0.07],
    );
    kit.glow.face(
      row,
      z + up,
      at([
        [-0.42, 0],
        [0.42, 0],
        [0.37, 0.3],
        [0.13, 0.43],
        [-0.13, 0.43],
        [-0.37, 0.3],
      ]),
      [],
      [0.045, 0.15, 0.19],
      0.006,
    );
    kit.glow.face(
      row,
      z + up,
      at([
        [0.2, 0.4],
        [0.3, 0.355],
        [-0.18, 0],
        [-0.32, 0],
      ]),
      [],
      [0.5, 0.06, 0.12],
      0.009,
    );
    kit.glow.face(
      row,
      z + up,
      at([
        [-0.07, 0.36],
        [0.07, 0.36],
        [0.07, 0.52],
        [-0.07, 0.52],
      ]),
      [],
      [0.18, 0.44, 0.5],
      0.01,
    );
    kit.glow.face(row, z + up, at(oval(0.64, 0.115, 0.155)), [], [0.24, 0.6, 0.66], 0.012);
    for (const s of [-1, 1]) {
      kit.glow.face(
        row,
        z + up,
        at([
          [s * 0.026 - 0.018, 0.27],
          [s * 0.026 + 0.018, 0.27],
          [s * 0.022 + 0.015, 0.4],
          [s * 0.022 - 0.015, 0.4],
        ]),
        [],
        [0.85, 0.95, 0.95],
        0.014,
      );
      kit.glow.face(
        row,
        z + up,
        at([
          [s * 0.045 - 0.02, 0.655],
          [s * 0.045 + 0.02, 0.655],
          [s * 0.045 + 0.02, 0.668],
          [s * 0.045 - 0.02, 0.668],
        ]),
        [],
        [0.02, 0.07, 0.09],
        0.016,
      );
    }
    kit.glow.face(
      row,
      z + up,
      at([
        [-0.035, 0.565],
        [0.035, 0.565],
        [0.035, 0.574],
        [-0.035, 0.574],
      ]),
      [],
      [0.02, 0.07, 0.09],
      0.016,
    );
    for (let k = 1; k < 26; k += 1)
      kit.glow.face(
        row,
        z + up,
        [
          [0, (high * k) / 26],
          [wide, (high * k) / 26],
          [wide, (high * k) / 26 + 0.008],
          [0, (high * k) / 26 + 0.008],
        ],
        [],
        [0.012, 0.03, 0.042],
        0.02,
      );
  },
  light: ({ put, half, t }) => {
    const up = t.size[1] ?? 3,
      wide = (t.size[2] ?? 0.3) / 2;
    put("trim", [-wide - 0.05, wide + 0.05], [-half - 0.05, half + 0.05], [up - 0.05, up], GREY(0.8));
    put("glow", [-wide, wide], [-half, half], [up - 0.065, up - 0.05], GREY(1));
  },
  guidepost: ({ put }) => {
    for (const v of [-0.66, 0.66]) {
      put("wood", [-0.18, 0.18], [v - 0.05, v + 0.05], [0, 0.04], GREY(0.6));
      put("wood", [-0.05, -0.01], [v - 0.03, v + 0.03], [0.04, 2.02], GREY(0.6));
    }
    put("wood", [-0.03, 0], [-0.66, 0.66], [0.75, 2.02], GREY(0.6));
  },
  inner_door: ({ put, half, t }) => {
    const high = t.size[1] ?? 2.1;
    put("wood", [0, 0.07], [-half - 0.12, half + 0.12], [0, high + 0.12], GREY(0.66));
    put("wood", [0.05, 0.09], [-half, half], [0, high], GREY(1.02));
    for (const [a, b] of [
      [0.2, 0.85],
      [1.05, high - 0.18],
    ])
      put("wood", [0.09, 0.105], [-half + 0.14, half - 0.14], [a, b], GREY(1.16));
    put("metal", [0.09, 0.15], [half - 0.12, half - 0.07], [0.95, 1.05], GREY(1.2));
  },
  /** One of the places at a long bench of judges: its floor, its panel to the room, ribs between it and the next, and a small desk on top. */
  place: ({ put, half, t }) => {
    const front = t.deep / 2;
    put("wood", [-front, front - 0.1], [-half, half], [0, UP], GREY(0.7));
    put("wood", [front - 0.12, front], [-half, half], [0.12, TOP]);
    put("paint", [front - 0.12, front + 0.03], [-half, half], [0, 0.12], [0.03, 0.022, 0.022]);
    for (const [a, b, v] of [
      [-0.41, -0.205, 1.2],
      [-0.2, 0, 1.08],
      [0, 0.2, 1.2],
      [0.205, 0.41, 1.08],
    ])
      put("wood", [front, front + 0.012], [a, b], [0.24, TOP - 0.1], GREY(v));
    for (const k of [-0.052, 0, 0.052])
      put("wood", [front, front + 0.045], [half + k - 0.019, half + k + 0.019], [0.12, TOP], GREY(0.86));
    put("wood", [front - 0.62, front + 0.06], [-half, half], [TOP, TOP + 0.045], GREY(0.8));
    put("wood", [front - 0.4, front - 0.06], [-0.4, 0.4], [TOP + 0.045, TOP + 0.16], GREY(0.95));
    put("paint", [front - 0.56, front - 0.42], [-0.12, 0.12], [TOP + 0.046, TOP + 0.052], PAPER);
    put("metal", [front - 0.3, front - 0.285], [0.3, 0.315], [TOP + 0.16, TOP + 0.42], GREY(0.25));
  },
  /** A high chair of red leather with cut corners in a wooden frame. */
  throne_red: ({ kit, put, line, z }) => {
    const back = line(-0.29, 0.36),
      behind = line(-0.36, 0.36);
    kit.wood.face(back, z, cut(0.35, 0.42, 1.62, 0.16, 0.36), [], GREY(0.72), 0);
    kit.wood.face(behind, z, cut(0.35, 0.42, 1.62, 0.16, 0.36), [], GREY(0.72), 0);
    kit.cloth.face(back, z, cut(0.3, 0.5, 1.56, 0.14, 0.36), [], RED, 0.05);
    put("cloth", [-0.27, 0.27], [-0.3, 0.3], [0.38, 0.5], RED);
    for (const s of [-1, 1]) {
      put("wood", [-0.36, -0.28], [s * 0.35 - 0.012, s * 0.35 + 0.012], [0.42, 1.46], GREY(0.6));
      put("wood", [-0.3, 0.2], [s * 0.36 - 0.035, s * 0.36 + 0.035], [0.64, 0.7], GREY(0.75));
      put("wood", [0.12, 0.18], [s * 0.36 - 0.03, s * 0.36 + 0.03], [0.1, 0.64], GREY(0.75));
    }
    put("wood", [-0.25, 0.25], [-0.25, 0.25], [0.06, 0.38], GREY(0.5));
  },
  /** A flat pillar of wood with ribs, from the floor up. */
  flutes: ({ put, half, t }) => {
    const high = t.size[1] ?? 4,
      n = Math.round(t.wide / 0.13),
      each = (t.wide - 0.08) / n;
    put("wood", [0, 0.07], [-half, half], [0, high], GREY(0.78));
    put("wood", [0.06, 0.15], [-half - 0.03, half + 0.03], [0, 0.3], GREY(0.7));
    for (let k = 0; k < n; k += 1)
      put(
        "wood",
        [0.06, 0.12],
        [-half + 0.04 + each * (k + 0.2), -half + 0.04 + each * (k + 0.8)],
        [0.3, high],
        GREY(1.1),
      );
  },
  /** A round column of marble with a plain head. */
  pillar: ({ kit, t, z }) => {
    const high = t.size[1] ?? 8,
      r = t.wide / 2;
    kit.stone.turned(
      t.at,
      z,
      [
        [r * 1.25, 0],
        [r * 1.25, 0.3],
        [r * 1.12, 0.36],
        [r * 1.12, 0.5],
        [r, 0.6],
      ],
      GREY(0.8),
      28,
    );
    kit.stone.turned(
      t.at,
      z,
      [
        [r, 0.6],
        [r * 0.96, high * 0.5],
        [r * 0.9, high - 0.6],
      ],
      GREY(1.05),
      28,
    );
    kit.metal.turned(
      t.at,
      z,
      [
        [r * 0.93, high - 0.66],
        [r * 0.98, high - 0.62],
        [r * 0.93, high - 0.56],
      ],
      GREY(0.9),
      28,
    );
    kit.stone.turned(
      t.at,
      z,
      [
        [r * 0.9, high - 0.6],
        [r * 1.05, high - 0.3],
        [r * 1.2, high - 0.25],
        [r * 1.2, high],
      ],
      GREY(0.95),
      28,
    );
  },
  /** Three shells of glass in bronze on a wall, light inside. */
  sconce: ({ kit, spot, put, z }) => {
    const at = spot(0, 0.16);
    put("metal", [0, 0.1], [-0.05, 0.05], [0.05, 0.4], GREY(0.9));
    kit.metal.turned(
      at,
      z - 0.16,
      [
        [0.001, 0],
        [0.04, 0.03],
        [0.05, 0.09],
        [0.09, 0.13],
        [0.1, 0.18],
      ],
      GREY(1),
      14,
    );
    for (const [up, a, b] of [
      [0.02, 0.09, 0.15],
      [0.2, 0.12, 0.185],
      [0.4, 0.15, 0.24],
    ]) {
      kit.glow.turned(
        at,
        z + up,
        [
          [a, 0],
          [(a + b) / 2, 0.1],
          [b, 0.2],
        ],
        GREY(0.92),
        16,
      );
      kit.metal.turned(
        at,
        z + up + 0.2,
        [
          [b - 0.004, 0],
          [b + 0.008, 0.008],
          [b - 0.004, 0.016],
        ],
        GREY(1.1),
        16,
      );
    }
  },
  /** A great lamp of bronze bars: rods from the ceiling, eight arms in a zigzag, a cup of light on each. */
  crown: ({ kit, t, z }) => {
    const [x, y] = t.at,
      r = t.wide / 2,
      drop = t.size[1] ?? 2.4,
      n = 8,
      at = (k: number, far: number): Point => {
        const a = (Math.PI * 2 * k) / n + Math.PI / 8;
        return [x + Math.cos(a) * far, y + Math.sin(a) * far];
      },
      bar = (a: Point, b: Point, up: number, thick: number, tint: number): void => {
        kit.metal.box([...a, ...b], z + up, z + up + thick, thick * 0.8, GREY(tint));
      };
    kit.metal.turned(
      t.at,
      z + drop - 0.12,
      [
        [0.001, 0],
        [0.24, 0.02],
        [0.28, 0.12],
      ],
      GREY(0.9),
      8,
    );
    for (let k = 0; k < n; k += 1) {
      if (k % 2) kit.metal.block(at(k, 0.13), 0, [-0.02, 0.02], [-0.02, 0.02], [z, z + drop - 0.1], GREY(1.1));
      for (const [up, far] of [
        [0, r],
        [0.22, r * 0.94],
      ])
        bar(at(k, far), at(k + 1, far), up, 0.07, 1);
      bar(at(k, 0.1), at(k, r), 0.02, 0.08, 0.9);
      bar(at(k, r * 0.94), at(k + 0.5, r * 0.5), 0.2, 0.05, 1.15);
      bar(at(k + 0.5, r * 0.5), at(k + 1, r * 0.94), 0.2, 0.05, 1.15);
      kit.metal.turned(
        at(k, r),
        z + 0.05,
        [
          [0.03, 0],
          [0.05, 0.2],
          [0.1, 0.26],
          [0.13, 0.42],
        ],
        GREY(1.15),
        10,
      );
      kit.glow.turned(
        at(k, r),
        z + 0.44,
        [
          [0.12, 0],
          [0.07, 0.05],
          [0.001, 0.07],
        ],
        GREY(1),
        10,
      );
    }
    for (const up of [0.6, 1.1, 1.6])
      if (up < drop - 0.2)
        kit.metal.turned(
          t.at,
          z + up,
          [
            [0.12, 0],
            [0.18, 0.02],
            [0.18, 0.08],
            [0.12, 0.1],
          ],
          GREY(1),
          8,
        );
  },
  /** A gilt frame with its empty canvas; what is painted on it comes from a file. A small plate of brass hangs under it. */
  painting: ({ put, half, t }) => {
    const high = t.size[1] ?? 3,
      rim = Math.min(0.2, t.wide * 0.05);
    put("paint", [0, 0.05], [-half, half], [0, high], [0.2, 0.18, 0.15]);
    for (const s of [-1, 1]) {
      put(
        "metal",
        [0, 0.11],
        [s * (half + rim / 2) - rim / 2, s * (half + rim / 2) + rim / 2],
        [-rim, high + rim],
        GREY(1.05),
      );
      put(
        "wood",
        [0, 0.08],
        [s * (half + rim) - 0.03, s * (half + rim) + 0.03],
        [-rim - 0.03, high + rim + 0.03],
        GREY(0.4),
      );
    }
    for (const [a, b] of [
      [-rim, 0],
      [high, high + rim],
    ])
      put("metal", [0, 0.11], [-half, half], [a, b], GREY(1.05));
    put("metal", [0, 0.03], [-0.22, 0.22], [-rim - 0.2, -rim - 0.08], GREY(1.3));
  },
  /** A gallery of wood over the end of a room: it looks to its front, its floor lies behind, with two rows of benches. */
  loft: ({ put, half, t }) => {
    const up = t.size[1] ?? 3.4,
      deep = t.size[2] ?? 3,
      n = Math.round(t.wide / 1.3),
      each = t.wide / n,
      [near, far] = LOFT;
    put("wood", [-deep, 0], [-half, half], [up - 0.12, up], GREY(0.8));
    put("wood", [-0.3, 0.02], [-half, half], [up - 0.42, up - 0.1], GREY(0.7));
    put("wood", [-0.08, 0], [-half, half], [up, up + 0.8]);
    put("wood", [-0.16, 0.08], [-half, half], [up + 0.8, up + 0.87], GREY(0.75));
    for (const a of [up - 0.1, up + 0.71]) put("wood", [0, 0.05], [-half, half], [a, a + 0.09], GREY(0.75));
    for (let k = 0; k < n; k += 1)
      put("wood", [0, 0.03], [-half + each * (k + 0.1), -half + each * (k + 0.9)], [up + 0.1, up + 0.62], GREY(1.15));
    put("wood", [-deep, -0.4], [-half, half], [up, up + near], GREY(0.75));
    put("wood", [-deep, -1.8], [-half, half], [up + near, up + far], GREY(0.75));
    for (const [a, rise] of [
      [-1.2, near],
      [-2.3, far],
    ]) {
      put("wood", [a - 0.2, a + 0.22], [-half + 0.5, half - 0.5], [up + rise + 0.41, up + rise + 0.46], GREY(1.05));
      put("wood", [a - 0.28, a - 0.22], [-half + 0.5, half - 0.5], [up + rise, up + rise + 0.92], GREY(0.9));
    }
  },
  /** A thin turned post. */
  post: ({ kit, t, z }) => {
    const high = t.size[1] ?? 3,
      r = t.wide / 2;
    kit.wood.turned(
      t.at,
      z,
      [
        [r * 1.3, 0],
        [r * 1.3, 0.35],
        [r * 0.8, 0.42],
        [r, 0.55],
        [r * 0.75, high - 0.5],
        [r * 1.1, high - 0.4],
        [r * 0.8, high - 0.32],
        [r * 1.35, high],
      ],
      GREY(0.85),
      14,
    );
  },
  /** The box of the jury: two rows of benches behind a panelled front, the second one higher. */
  jury: ({ put, half, t }) => {
    const a = t.deep / 2,
      [near, far] = JURY,
      n = Math.round(t.wide / 0.9),
      each = t.wide / n;
    put("wood", [a - 0.06, a], [-half, half], [0, 1.02]);
    put("wood", [a - 0.12, a + 0.06], [-half - 0.05, half + 0.05], [1.02, 1.08], GREY(0.78));
    for (let k = 0; k < n; k += 1)
      put("wood", [a, a + 0.03], [-half + each * (k + 0.1), -half + each * (k + 0.9)], [0.16, 0.9], GREY(1.12));
    for (const s of [-1, 1]) put("wood", [-a, a], [s * half - 0.035, s * half + 0.035], [0, 1.08], GREY(0.9));
    for (const [mid, up] of [
      [near, 0.2],
      [far, 0.5],
    ]) {
      put("wood", [mid - 0.42, mid + 0.55], [-half, half], [0, up], GREY(0.7));
      put("wood", [mid - 0.22, mid + 0.22], [-half + 0.05, half - 0.05], [up + 0.41, up + 0.46], GREY(1.05));
      put("wood", [mid - 0.3, mid - 0.24], [-half + 0.05, half - 0.05], [up, up + 0.92], GREY(0.92));
    }
  },
  /** An iron stove with its pipe up to the ceiling, on a plate of zinc. */
  stove: ({ kit, t, z, put }) => {
    const high = t.size[1] ?? 6,
      iron: Tint = [0.028, 0.028, 0.03];
    put("metal", [-0.55, 0.55], [-0.55, 0.55], [0, 0.02], GREY(0.5));
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        put("paint", [a * 0.2 - 0.025, a * 0.2 + 0.025], [b * 0.2 - 0.025, b * 0.2 + 0.025], [0.02, 0.24], iron);
    kit.paint.turned(
      t.at,
      z,
      [
        [0.001, 0.22],
        [0.3, 0.22],
        [0.33, 0.28],
        [0.29, 0.36],
        [0.3, 0.62],
        [0.34, 0.68],
        [0.29, 0.76],
        [0.27, 1.12],
        [0.32, 1.18],
        [0.3, 1.24],
        [0.12, 1.36],
        [0.085, 1.38],
        [0.085, high],
      ],
      iron,
      20,
    );
    put("glow", [0.28, 0.305], [-0.09, 0.09], [0.44, 0.56], [0.9, 0.26, 0.05]);
    for (const q of [-0.05, 0, 0.05]) put("paint", [0.3, 0.315], [q - 0.008, q + 0.008], [0.42, 0.58], iron);
  },
  /** A gas lamp for the middle of a room: a rod from the ceiling, four bent arms, a globe on each. */
  gasolier: ({ kit, t, z }) => {
    const [x, y] = t.at,
      r = t.wide / 2,
      drop = t.size[1] ?? 2.4;
    kit.metal.turned(
      t.at,
      z,
      [
        [0.001, 0],
        [0.05, 0.03],
        [0.09, 0.12],
        [0.05, 0.2],
        [0.018, 0.26],
        [0.018, drop - 0.1],
        [0.12, drop - 0.06],
        [0.14, drop],
      ],
      GREY(1),
      12,
    );
    for (let k = 0; k < 4; k += 1) {
      const a = (Math.PI * k) / 2 + 0.6,
        c = Math.cos(a),
        s = Math.sin(a),
        steps = [
          [0.05, 0.1],
          [0.35, -0.02],
          [0.75, 0],
          [1, 0.14],
        ];
      for (let q = 1; q < steps.length; q += 1) {
        const [p, up] = steps[q - 1],
          [e, top] = steps[q];
        kit.metal.box(
          [x + c * r * p, y + s * r * p, x + c * r * e, y + s * r * e],
          z + up,
          z + up + 0.03,
          0.03,
          GREY(1),
          0,
          1,
          top - up,
        );
      }
      const at: Point = [x + c * r, y + s * r];
      kit.metal.turned(
        at,
        z + 0.12,
        [
          [0.02, 0],
          [0.05, 0.05],
          [0.06, 0.08],
        ],
        GREY(1.1),
        10,
      );
      kit.glow.turned(
        at,
        z + 0.2,
        [
          [0.06, 0],
          [0.12, 0.06],
          [0.13, 0.13],
          [0.09, 0.22],
          [0.06, 0.24],
        ],
        GREY(1),
        14,
      );
    }
  },
  /** A gas lamp on a wall. */
  gaslight: ({ kit, spot, put, z }) => {
    put("metal", [0, 0.03], [-0.07, 0.07], [-0.12, 0.12], GREY(0.9));
    put("metal", [0.02, 0.26], [-0.015, 0.015], [-0.015, 0.015], GREY(1));
    const at = spot(0, 0.26);
    kit.metal.turned(
      at,
      z - 0.03,
      [
        [0.02, 0],
        [0.05, 0.05],
        [0.06, 0.08],
      ],
      GREY(1.1),
      10,
    );
    kit.glow.turned(
      at,
      z + 0.05,
      [
        [0.06, 0],
        [0.11, 0.06],
        [0.12, 0.12],
        [0.08, 0.21],
        [0.055, 0.23],
      ],
      GREY(1),
      14,
    );
  },
  /** Pillars, a beam and a gable of wood on the wall behind a judge. */
  canopy: ({ kit, put, line, half, t, z }) => {
    const high = t.size[1] ?? 4.6,
      foot = line(0.1, half),
      rise = t.wide * 0.16;
    for (const s of [-1, 1]) {
      put("wood", [0, 0.2], [s * (half - 0.25) - 0.25, s * (half - 0.25) + 0.25], [0, high], GREY(0.88));
      put("wood", [0, 0.28], [s * (half - 0.25) - 0.32, s * (half - 0.25) + 0.32], [0, 0.5], GREY(0.75));
      put("wood", [0, 0.28], [s * (half - 0.25) - 0.32, s * (half - 0.25) + 0.32], [high - 0.2, high], GREY(0.75));
      for (const q of [-0.13, 0, 0.13])
        put(
          "wood",
          [0.2, 0.225],
          [s * (half - 0.25) + q - 0.035, s * (half - 0.25) + q + 0.035],
          [0.6, high - 0.3],
          GREY(1.15),
        );
    }
    put("wood", [0, 0.32], [-half - 0.1, half + 0.1], [high, high + 0.42], GREY(0.95));
    put("wood", [0, 0.46], [-half - 0.2, half + 0.2], [high + 0.42, high + 0.54], GREY(0.75));
    kit.wood.face(
      foot,
      z + high + 0.54,
      [
        [0, 0],
        [t.wide, 0],
        [half, rise],
      ],
      [],
      GREY(1.05),
      0.1,
    );
    const [a, b, c, d] = line(0.22, half + 0.2);
    for (const [x, y] of [
      [a, b],
      [c, d],
    ])
      kit.wood.box(
        [x, y, (a + c) / 2, (b + d) / 2],
        z + high + 0.5,
        z + high + 0.64,
        0.44,
        GREY(0.75),
        0,
        1,
        rise + 0.08,
      );
  },
  low_table: ({ kit, t, z }) => {
    kit.wood.turned(
      t.at,
      z,
      [
        [0.3, 0],
        [0.3, 0.05],
        [0.08, 0.1],
        [0.08, 0.36],
        [t.wide / 2, 0.38],
        [t.wide / 2, 0.43],
        [0.001, 0.43],
      ],
      GREY(1),
      28,
    );
  },
  terminal: ({ put }) => {
    put("wood", [-0.2, 0.2], [-0.3, 0.3], [0, 1], GREY(0.7));
    put("paint", [-0.18, 0.18], [-0.28, 0.28], [1, 1.04], DARK);
    put("glow", [-0.15, 0.15], [-0.25, 0.25], [1.04, 1.044], [0.12, 0.5, 0.55]);
  },
};
