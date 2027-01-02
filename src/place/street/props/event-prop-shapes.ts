import { grain } from "../../../base/core/hash-noise.ts";
import { Form, GLOW, LARCH, LEAF, MATTE, METAL, pick, tint, WOOD } from "./handmade-props.ts";
import type { Level } from "./prop-rows.ts";

type Shop = { w: number; d: number; paint: number[] };

const DARK = [0.24, 0.14, 0.08],
  CORD = [0.05, 0.045, 0.04],
  WARM = [0.95, 0.74, 0.42],
  PALE = [0.96, 0.86, 0.66],
  FIR = [
    [0.035, 0.1, 0.045],
    [0.05, 0.13, 0.05],
    [0.03, 0.085, 0.05],
  ];
const ring = <T>(n: number, f: (a: number, k: number) => T): T[] =>
    Array.from({ length: n }, (_, k) => f((k / n) * Math.PI * 2, k)),
  plus = (a: number[], b: number[]): number[] => a.map((v, k) => v + b[k]);
export const bulb = (f: Form, [x, y, z]: number[], r: number, colour = WARM, look = GLOW): void => {
  const p = [
    [r, 0, 0],
    [0, 0, r],
    [-r, 0, 0],
    [0, 0, -r],
  ].map((q) => plus(q, [x, y, z]));
  for (let k = 0; k < 4; k += 1) {
    const a = p[k],
      b = p[(k + 1) % 4];
    f.face([b, a, [x, y + r, z]], colour, look);
    f.face([a, b, [x, y - r, z]], colour, look);
  }
};
const globe = (f: Form, mid: number[], r: number, n: number): void => {
  const at = (a: number, b: number): number[] =>
      [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)].map((v, k) => mid[k] + v * r),
    rows = Math.ceil(n / 2);
  for (let j = 0; j < rows; j += 1)
    for (let k = 0; k < n; k += 1) {
      const [a, b] = [k, k + 1].map((v) => (v / n) * Math.PI * 2),
        [c, d] = [j, j + 1].map((v) => (v / rows) * Math.PI);
      f.face([at(a, c), at(b, c), at(b, d), at(a, d)], [0.9, 0.6, 0.3], GLOW);
    }
};
const path = (f: Form, points: number[][], wide: number, tall: number, colour: number[], look = WOOD): void => {
  for (let k = 1; k < points.length; k += 1) f.beam(points[k - 1], points[k], wide, tall, colour, look);
};

const HANG = 5.9,
  SAG = 0.95,
  stringAt = (wide: number, u: number): [number, number, number] => [(u - 0.5) * wide, HANG - SAG * 4 * u * (1 - u), 0];
export const stringBulbs = (wide: number, level: Level): [number, number, number][] => {
  const many = pick(level, Math.round(wide / 0.42), Math.round(wide / 0.62), Math.round(wide / 1.25));
  return Array.from({ length: many }, (_, k) => {
    const [x, y, z] = stringAt(wide, (k + 0.5) / many);
    return [x, y - 0.09, z];
  });
};
const string =
  (wide: number) =>
  (level: Level): Form => {
    const f = new Form(),
      parts = pick(level, 18, 8, 4),
      r = pick(level, 0.05, 0.062, 0.1);
    path(
      f,
      Array.from({ length: parts + 1 }, (_, k) => stringAt(wide, k / parts)),
      0.016,
      0.016,
      CORD,
      0,
    );
    for (const at of stringBulbs(wide, level)) bulb(f, at, r);
    return f;
  };

const CLOTH = 4,
  CREAM = [0.74, 0.66, 0.5],
  RED = [0.46, 0.05, 0.035],
  GREEN = [0.05, 0.2, 0.11],
  GOLD = [0.56, 0.31, 0.04],
  BLUE = [0.04, 0.17, 0.24],
  IRON = [0.028, 0.028, 0.03],
  MEAT = [0.2, 0.055, 0.02];
const bunting =
  (wide: number, tones = [RED, CREAM, BLUE, GOLD, GREEN]) =>
  (level: Level): Form => {
    const f = new Form(),
      at = (u: number): number[] => [(u - 0.5) * wide, HANG - SAG * 4 * u * (1 - u), 0],
      parts = pick(level, 18, 8, 4),
      many = pick(level, Math.round(wide / 0.42), Math.round(wide / 0.42), Math.round(wide / 0.9)),
      w = pick(level, 0.14, 0.15, 0.3);
    path(
      f,
      Array.from({ length: parts + 1 }, (_, k) => at(k / parts)),
      0.012,
      0.012,
      CORD,
      0,
    );
    for (let k = 0; k < many; k += 1) {
      const [x, y] = at((k + 0.5) / many),
        lean = 0.05 * Math.sin(k * 2.4);
      f.face(
        [
          [x - w, y, 0],
          [x + lean, y - w * 2.5, lean * 2],
          [x + w, y, 0],
        ],
        tones[k % tones.length],
        MATTE,
      );
    }
    return f;
  };
const FLAGS = [
  [0.5, 0.012, 0.018],
  [0.8, 0.78, 0.74],
];
const STROKES = {
  C: [
    [2, 3.3, 1.5, 4],
    [1.5, 4, 0.5, 4],
    [0.5, 4, 0, 3.2],
    [0, 3.2, 0, 0.8],
    [0, 0.8, 0.5, 0],
    [0.5, 0, 1.5, 0],
    [1.5, 0, 2, 0.7],
  ],
  W: [
    [0, 4, 0.45, 0],
    [0.45, 0, 1, 2.6],
    [1, 2.6, 1.55, 0],
    [1.55, 0, 2, 4],
  ],
  A: [
    [0, 0, 1, 4],
    [1, 4, 2, 0],
    [0.5, 1.5, 1.5, 1.5],
  ],
  D: [
    [0, 0, 0, 4],
    [0, 4, 1.2, 4],
    [1.2, 4, 2, 3],
    [2, 3, 2, 1],
    [2, 1, 1.2, 0],
    [1.2, 0, 0, 0],
  ],
  E: [
    [0, 0, 0, 4],
    [0, 4, 1.9, 4],
    [0, 2.1, 1.5, 2.1],
    [0, 0, 1.9, 0],
  ],
  L: [
    [0, 4, 0, 0],
    [0, 0, 1.9, 0],
  ],
  M: [
    [0, 0, 0, 4],
    [0, 4, 1, 1.6],
    [1, 1.6, 2, 4],
    [2, 4, 2, 0],
  ],
  N: [
    [0, 0, 0, 4],
    [0, 4, 2, 0],
    [2, 0, 2, 4],
  ],
  O: [
    [0.5, 0, 0, 0.8],
    [0, 0.8, 0, 3.2],
    [0, 3.2, 0.5, 4],
    [0.5, 4, 1.5, 4],
    [1.5, 4, 2, 3.2],
    [2, 3.2, 2, 0.8],
    [2, 0.8, 1.5, 0],
    [1.5, 0, 0.5, 0],
  ],
  P: [
    [0, 0, 0, 4],
    [0, 4, 1.5, 4],
    [1.5, 4, 2, 3.4],
    [2, 3.4, 2, 2.6],
    [2, 2.6, 1.5, 2],
    [1.5, 2, 0, 2],
  ],
  T: [
    [1, 0, 1, 4],
    [0, 4, 2, 4],
  ],
  Y: [
    [1, 0, 1, 2],
    [1, 2, 0, 4],
    [1, 2, 2, 4],
  ],
  R: [
    [0, 0, 0, 4],
    [0, 4, 1.5, 4],
    [1.5, 4, 2, 3.4],
    [2, 3.4, 2, 2.6],
    [2, 2.6, 1.5, 2],
    [1.5, 2, 0, 2],
    [0.9, 2, 2, 0],
  ],
  I: [[1, 0, 1, 4]],
  B: [
    [0, 0, 0, 4],
    [0, 4, 1.4, 4],
    [1.4, 4, 1.9, 3.5],
    [1.9, 3.5, 1.9, 2.6],
    [1.9, 2.6, 1.4, 2.1],
    [0, 2.1, 1.4, 2.1],
    [1.4, 2.1, 2, 1.6],
    [2, 1.6, 2, 0.6],
    [2, 0.6, 1.4, 0],
    [1.4, 0, 0, 0],
  ],
  S: [
    [2, 3.5, 1.5, 4],
    [1.5, 4, 0.5, 4],
    [0.5, 4, 0, 3.4],
    [0, 3.4, 0, 2.7],
    [0, 2.7, 0.5, 2.1],
    [0.5, 2.1, 1.5, 1.9],
    [1.5, 1.9, 2, 1.3],
    [2, 1.3, 2, 0.6],
    [2, 0.6, 1.5, 0],
    [1.5, 0, 0.5, 0],
    [0.5, 0, 0, 0.5],
  ],
};
type Letter = keyof typeof STROKES;
const written = (f: Form, word: string, y: number, z: number, high: number, colour: number[]): void => {
  const k = high / 4,
    step = 3.1 * k,
    from = -(word.length * step - 1.1 * k) / 2;
  [...word].forEach((c, n) => {
    for (const [a, b, p, q] of STROKES[c as Letter])
      f.beam(
        [from + n * step + a * k, y + b * k, z],
        [from + n * step + p * k, y + q * k, z],
        0.62 * k,
        0.03,
        colour,
        MATTE,
      );
  });
};
export const drum = (
  f: Form,
  [x, y, z]: number[],
  r: number,
  long: number,
  n: number,
  colour: number[],
  look: number,
): void => {
  const at = (a: number, s: number): number[] => [x + (s * long) / 2, y + Math.cos(a) * r, z + Math.sin(a) * r];
  for (let k = 0; k < n; k += 1) {
    const a = (k / n) * Math.PI * 2,
      b = ((k + 1) / n) * Math.PI * 2,
      up = (v: number): number[] => [0, Math.cos(v), Math.sin(v)];
    f.face([at(a, -1), at(b, -1), at(b, 1), at(a, 1)], colour, look, [up(a), up(b), up(b), up(a)]);
    f.face([at(a, 1), at(b, 1), [x + long / 2 + 0.05, y, z]], colour, look, [1, 0, 0]);
    f.face([at(b, -1), at(a, -1), [x - long / 2 - 0.05, y, z]], colour, look, [-1, 0, 0]);
  }
};
const stand =
  (paint: number[], word: string, sells: (f: Form, level: Level, shop: Shop) => void) =>
  (level: Level): Form => {
    const f = new Form(),
      w = 4.8,
      d = 3.4,
      wall = 2.45,
      ridge = 3.35,
      stripes = pick(level, 12, 8, 4);
    for (const x of [-w / 2, w / 2])
      for (const z of [-d / 2, d / 2]) f.box([x - 0.05, 0, z - 0.05], [x + 0.05, wall, z + 0.05], LARCH, WOOD, "bt");
    for (const z of [-d / 2, d / 2]) f.beam([-w / 2, wall, z], [w / 2, wall, z], 0.08, 0.1, LARCH);
    for (let k = 0; k < stripes; k += 1) {
      const x0 = -w / 2 - 0.2 + ((w + 0.4) * k) / stripes,
        x1 = x0 + (w + 0.4) / stripes,
        c = k % 2 ? CREAM : paint;
      for (const s of [-1, 1]) {
        const z = s * (d / 2 + 0.25),
          eave = wall - 0.02,
          p = [
            [x0, ridge, 0],
            [x1, ridge, 0],
            [x1, eave, z],
            [x0, eave, z],
          ];
        f.face(s > 0 ? [p[3], p[2], p[1], p[0]] : p, c, CLOTH);
        const q = [
          [x0, eave, z],
          [x1, eave, z],
          [(x0 + x1) / 2, eave - 0.32, z],
        ];
        f.face(s > 0 ? [q[2], q[1], q[0]] : q, c, CLOTH);
        f.face(
          [
            [x0, eave, z],
            [x1, eave, z],
            [x1, eave - 0.16, z],
            [x0, eave - 0.16, z],
          ],
          c,
          CLOTH,
        );
      }
    }
    f.box([-w / 2 + 0.15, 0, d / 2 - 0.55], [w / 2 - 0.15, 0.98, d / 2 - 0.05], tint(paint, 0.85), WOOD, "bt");
    f.box([-w / 2 + 0.05, 0.98, d / 2 - 0.65], [w / 2 - 0.05, 1.04, d / 2 + 0.05], LARCH, WOOD);
    if (level !== "far")
      for (let k = 1; k < 8; k += 1) {
        const x = -w / 2 + 0.15 + ((w - 0.3) * k) / 8;
        f.box([x - 0.012, 0.03, d / 2 - 0.05], [x + 0.012, 0.95, d / 2 - 0.04], tint(paint, 0.55), WOOD, "bn");
      }
    f.box([-2.0, ridge - 0.42, d / 2 + 0.22], [2.0, ridge + 0.52, d / 2 + 0.28], paint, WOOD);
    if (level !== "far") written(f, word, ridge - 0.25, d / 2 + 0.31, word.length > 4 ? 0.52 : 0.6, CREAM);
    else f.box([-0.95, ridge - 0.2, d / 2 + 0.28], [0.95, ridge + 0.3, d / 2 + 0.3], tint(CREAM, 0.6), MATTE, "bnewt");
    for (const x of [-1.8, 1.8])
      f.beam([x, wall - 0.05, d / 2 + 0.2], [x, ridge - 0.4, d / 2 + 0.25], 0.05, 0.05, DARK);
    sells(f, level, { w, d, paint });
    if (level !== "far")
      for (const x of [-1.2, 0, 1.2]) {
        f.beam([x, ridge - 0.05, 0], [x, ridge - 0.5, 0], 0.012, 0.012, CORD, 0);
        bulb(f, [x, ridge - 0.56, 0], 0.075);
      }
    return f;
  };
export const can = (
  f: Form,
  [x, y, z]: number[],
  r: number,
  high: number,
  n: number,
  side: number[],
  top: number[],
  look = MATTE,
): void => {
  const at = (a: number, h: number): number[] => [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r];
  for (let k = 0; k < n; k += 1) {
    const a = (k / n) * Math.PI * 2,
      b = ((k + 1) / n) * Math.PI * 2,
      out = (v: number): number[] => [Math.cos(v), 0, Math.sin(v)];
    f.face([at(b, 0), at(a, 0), at(a, high), at(b, high)], side, look, [out(b), out(a), out(a), out(b)]);
    f.face([at(b, high), at(a, high), [x, y + high, z]], top, look, [0, 1, 0]);
  }
};
const grill = (f: Form, level: Level, { d }: Shop): void => {
  const close = level === "close";
  f.box([-0.4, 0.72, -0.62], [2.0, 0.94, 0.12], IRON, METAL, "t");
  f.face(
    [
      [-0.38, 0.86, 0.1],
      [1.98, 0.86, 0.1],
      [1.98, 0.86, -0.6],
      [-0.38, 0.86, -0.6],
    ],
    [0.62, 0.16, 0.03],
    GLOW,
  );
  if (level !== "far")
    for (const x of [-0.3, 1.9])
      for (const z of [-0.55, 0.05]) f.box([x - 0.03, 0, z - 0.03], [x + 0.03, 0.72, z + 0.03], IRON, METAL, "bt");
  for (let k = 0, n = pick(level, 7, 5, 2); k < n; k += 1) {
    const x0 = -0.32 + (2.26 * k) / n,
      x1 = x0 + 2.26 / n - 0.05;
    f.box([x0, 0.94, -0.55], [x1, 0.975, 0.05], tint(MEAT, 0.85 + 0.3 * ((k * 0.618) % 1)), MATTE, "b");
    if (close)
      for (let q = 0; q < 9; q += 1) {
        const z = -0.52 + q * 0.064;
        f.box([x0 + 0.01, 0.975, z], [x1 - 0.01, 0.99, z + 0.034], tint(MEAT, 1.5), MATTE, "b");
      }
  }
  drum(f, [-1.35, 1.0, -0.7], 0.42, 1.5, pick(level, 16, 9, 5), IRON, METAL);
  f.box([-0.72, 1.0, -0.78], [-0.56, 2.75, -0.62], IRON, METAL, "b");
  if (level !== "far")
    for (const x of [-1.9, -0.85]) f.box([x - 0.04, 0, -0.95], [x + 0.04, 0.65, -0.45], IRON, METAL, "bt");
  if (level !== "far")
    for (let k = 0, n = pick(level, 9, 5, 0); k < n; k += 1) {
      const x = -1.9 + k * (3.8 / n),
        z = d / 2 - 0.38;
      if (k % 3 === 1) f.box([x, 1.04, z - 0.12], [x + 0.3, 1.07 + 0.03 * (k % 4), z + 0.14], CREAM, MATTE, "b");
      else f.box([x, 1.04, z], [x + 0.07, 1.25, z + 0.07], k % 2 ? RED : GOLD, MATTE, "b");
    }
};
const ribs = (paint: number[]) => stand(paint, "RIBS", grill);
const DOUGH = [0.52, 0.27, 0.085],
  SUGAR = [0.7, 0.52, 0.3],
  GLASS = [0.62, 0.66, 0.6],
  LEMON = [0.82, 0.62, 0.05],
  PEEL = [0.86, 0.7, 0.1];
const pastry = (f: Form, level: Level, { w, d }: Shop): void => {
  const z = d / 2 - 0.35,
    many = pick(level, 14, 8, 3),
    n = pick(level, 10, 6, 4);
  f.box([-1.5, 0, -0.7], [0.9, 0.86, 0.0], tint(LARCH, 0.8), WOOD, "b");
  for (const x of [-1.0, 0.3]) can(f, [x, 0.86, -0.35], 0.3, 0.2, pick(level, 16, 9, 5), IRON, DOUGH, METAL);
  for (let k = 0; k < many; k += 1) {
    const x = -w / 2 + 0.5 + ((w - 1) * k) / (many - 1),
      at = (a: number, h: number): number[] => [x + Math.cos(a) * 0.085, h, z + Math.sin(a) * 0.17];
    for (let q = 0; q < n; q += 1) {
      const a = (q / n) * Math.PI * 2,
        b = ((q + 1) / n) * Math.PI * 2;
      f.face([at(b, 1.045), at(a, 1.045), at(a, 1.075), at(b, 1.075)], tint(DOUGH, 0.8), MATTE, [
        Math.cos(a),
        0,
        Math.sin(a),
      ]);
      f.face([at(b, 1.075), at(a, 1.075), [x, 1.085, z]], k % 3 ? DOUGH : SUGAR, MATTE, [0, 1, 0]);
    }
  }
};
const lemonade = (f: Form, level: Level, { w, d }: Shop): void => {
  const z = d / 2 - 0.34,
    n = pick(level, 16, 9, 5);
  for (const x of [-1.6, -0.9, 0.9, 1.6]) {
    can(f, [x, 1.04, z], 0.15, 0.4, n, LEMON, GLASS);
    can(f, [x, 1.44, z], 0.11, 0.05, n, LARCH, LARCH);
  }
  if (level !== "far")
    for (let k = 0; k < 9; k += 1)
      can(f, [-0.45 + 0.11 * k, 1.04, z + 0.12], 0.035, 0.12, 6, CREAM, k % 2 ? LEMON : CREAM);
  f.box([-1.3, 0, -0.9], [1.3, 0.7, -0.1], tint(LARCH, 0.75), WOOD, "b");
  for (let k = 0, all = pick(level, 40, 18, 0); k < all; k += 1) {
    const x = -1.15 + 0.23 * (k % 11),
      row = Math.floor(k / 11),
      r = pick(level, 0.085, 0.1, 0.1);
    bulb(f, [x + 0.06 * (row % 2), 0.76 + 0.03 * ((k * 0.618) % 1), -0.76 + 0.19 * row], r, PEEL, MATTE);
  }
};
const SHIRTS = [
  [0.012, 0.115, 0.42],
  [0.025, 0.25, 0.075],
  [0.74, 0.41, 0.009],
  [0.69, 0.12, 0.023],
  [0.15, 0.05, 0.35],
  [0.009, 0.27, 0.3],
  [0.62, 0.05, 0.19],
  [0.43, 0.023, 0.03],
];
const shirts = (f: Form, level: Level, { w, d }: Shop): void => {
  const z = d / 2 - 0.32,
    many = pick(level, 5, 3, 1),
    high = 0.34;
  SHIRTS.forEach((c, k) => {
    const x = -w / 2 + 0.45 + ((w - 0.9) * k) / 7;
    for (let q = 0; q < many; q += 1) {
      const y = 1.045 + (high * q) / many,
        off = level === "close" ? 0.012 * Math.sin(k * 5 + q * 2.3) : 0;
      f.box(
        [x - 0.16 + off, y, z - 0.2],
        [x + 0.16 + off, y + high / many - (many > 1 ? 0.012 : 0), z + 0.19],
        tint(c, 0.86 + 0.2 * (q % 2)),
        CLOTH,
        "b",
      );
    }
  });
  for (const [x, z0, s] of [
    [-1.7, -0.8, 0.5],
    [-1.1, -1.0, 0.42],
    [1.3, -0.9, 0.55],
    [1.35, -0.9, 0.36],
  ]) {
    const y = s === 0.36 ? 0.5 : 0;
    f.box([x - s / 2, y, z0 - s / 2], [x + s / 2, y + s * 0.9, z0 + s / 2], [0.36, 0.24, 0.13], MATTE, "b");
  }
};
const FLOOR = 0.9;
const stage =
  (paint: number[]) =>
  (level: Level): Form => {
    const f = new Form(),
      wide = 5.6,
      back = -3.6,
      front = 3.6,
      top = 5.5,
      n = pick(level, 18, 11, 7),
      hoops = pick(level, 5, 5, 2),
      arc = (a: number, z: number): number[] => [-Math.cos(a) * wide, 1.7 + Math.sin(a) * (top - 1.7), z],
      legs = level !== "far";
    f.box([-wide - 0.3, FLOOR - 0.12, back - 0.2], [wide + 0.3, FLOOR, front + 0.4], LARCH, WOOD);
    f.box([-wide - 0.2, 0, back], [wide + 0.2, FLOOR - 0.12, front + 0.3], DARK, WOOD, "bt");
    if (legs)
      for (let k = 0; k < 24; k += 1) {
        const x = -wide - 0.2 + ((2 * wide + 0.4) * (k + 0.5)) / 24;
        f.box(
          [x - 0.2, 0.04, front + 0.3],
          [x + 0.2, FLOOR - 0.14, front + 0.33],
          tint(LARCH, 0.75 + 0.2 * (k % 2)),
          WOOD,
          "bn",
        );
      }
    for (let h = 0; h < hoops; h += 1) {
      const z = back + ((front - back) * h) / (hoops - 1);
      path(
        f,
        [[-wide, FLOOR, z], ...Array.from({ length: n + 1 }, (_, k) => arc((k / n) * Math.PI, z)), [wide, FLOOR, z]],
        0.12,
        0.16,
        LARCH,
      );
    }
    for (let k = 0; k < n; k += 1) {
      const a = (k / n) * Math.PI,
        b = ((k + 1) / n) * Math.PI,
        c = k % 2 ? CREAM : paint,
        p = (v: number, z: number): number[] => {
          const [x, y] = arc(v, z);
          return [x * 1.02, y + 0.1, z];
        };
      f.face([p(a, front + 0.5), p(b, front + 0.5), p(b, back), p(a, back)], c, CLOTH);
      f.face([p(a, back), p(b, back), [0, FLOOR, back]], tint(CREAM, 0.8), CLOTH, [0, 0, 1]);
    }
    for (const s of [-1, 1])
      f.face(
        [
          [s * wide * 1.02, 1.8, back],
          [s * wide * 1.02, FLOOR, back],
          [0, FLOOR, back],
        ],
        tint(CREAM, 0.8),
        CLOTH,
        [0, 0, 1],
      );
    const lamps = pick(level, 22, 14, 7);
    for (let k = 0; k < lamps; k += 1) {
      const [x, y] = arc(((k + 0.5) / lamps) * Math.PI, 0);
      bulb(f, [x * 0.97, y - 0.16, front + 0.1], pick(level, 0.07, 0.085, 0.14));
    }
    for (const s of [-1, 1]) {
      f.box([s * 5.05 - 0.38, FLOOR, front - 0.75], [s * 5.05 + 0.38, FLOOR + 1.5, front - 0.1], IRON, MATTE, "b");
      if (legs)
        for (const [y, r] of [
          [0.45, 0.27],
          [1.08, 0.2],
        ]) {
          const z = front - 0.09;
          for (let k = 0; k < 10; k += 1) {
            const a = (k / 10) * Math.PI * 2,
              b = ((k + 1) / 10) * Math.PI * 2;
            f.face(
              [
                [s * 5.05, FLOOR + y, z],
                [s * 5.05 + Math.cos(a) * r, FLOOR + y + Math.sin(a) * r, z],
                [s * 5.05 + Math.cos(b) * r, FLOOR + y + Math.sin(b) * r, z],
              ],
              [0.11, 0.1, 0.09],
              MATTE,
              [0, 0, 1],
            );
          }
        }
    }
    if (!legs) return f;
    const round = pick(level, 18, 10, 6),
      brass = [0.62, 0.4, 0.1],
      gloss = [0.3, 0.03, 0.025],
      skin = [0.72, 0.68, 0.6];
    {
      const at = (a: number): number[] => [0.2 + Math.cos(a) * 0.3, FLOOR + 0.32 + Math.sin(a) * 0.3],
        z0 = -1.45,
        z1 = -1.05;
      for (let k = 0; k < round; k += 1) {
        const a = (k / round) * Math.PI * 2,
          b = ((k + 1) / round) * Math.PI * 2;
        f.face(
          [
            [...at(a), z1],
            [...at(b), z1],
            [...at(b), z0],
            [...at(a), z0],
          ],
          gloss,
          MATTE,
          [Math.cos(a), Math.sin(a), 0],
        );
        f.face(
          [
            [0.2, FLOOR + 0.32, z1],
            [...at(a), z1],
            [...at(b), z1],
          ],
          skin,
          MATTE,
          [0, 0, 1],
        );
      }
    }
    for (const [x, z, y, r, high] of [
      [-0.18, -1.35, 0.62, 0.17, 0.2],
      [0.55, -1.35, 0.62, 0.18, 0.22],
      [0.98, -1.75, 0.3, 0.24, 0.36],
      [-0.5, -1.75, 0.5, 0.19, 0.14],
    ])
      can(f, [x, FLOOR + y, z], r, high, round, gloss, skin);
    for (const [x, z, y, r] of [
      [-0.85, -1.4, 1.05, 0.24],
      [1.15, -1.25, 1.2, 0.28],
      [-0.75, -2.0, 0.85, 0.19],
    ]) {
      can(f, [x, FLOOR + y, z], r, 0.015, round, brass, brass, METAL);
      f.beam([x, FLOOR, z], [x, FLOOR + y, z], 0.025, 0.025, IRON, METAL);
    }
    {
      const [x, z] = [-2.6, -0.6],
        tone = [0.36, 0.14, 0.04];
      for (const [y, r] of [
        [0.34, 0.34],
        [0.86, 0.26],
      ])
        for (let k = 0; k < round; k += 1) {
          const a = (k / round) * Math.PI * 2,
            b = ((k + 1) / round) * Math.PI * 2,
            p = (v: number, q: number): number[] => [x + Math.cos(v) * r, FLOOR + y + Math.sin(v) * r * 1.05, z + q];
          f.face([[x, FLOOR + y, z + 0.13], p(a, 0.1), p(b, 0.1)], tone, WOOD, [0, 0, 1]);
          f.face([[x, FLOOR + y, z - 0.13], p(b, -0.1), p(a, -0.1)], tone, WOOD, [0, 0, -1]);
          f.face([p(a, 0.1), p(a, -0.1), p(b, -0.1), p(b, 0.1)], tint(tone, 0.7), WOOD, [Math.cos(a), Math.sin(a), 0]);
        }
      f.beam([x, FLOOR + 1.05, z + 0.12], [x, FLOOR + 1.85, z + 0.06], 0.06, 0.05, DARK);
      f.box([x - 0.07, FLOOR + 1.8, z - 0.02], [x + 0.07, FLOOR + 1.98, z + 0.1], DARK, WOOD);
    }
    {
      const x = 2.9,
        z = -0.9;
      f.box([x - 0.35, FLOOR, z - 0.75], [x + 0.05, FLOOR + 1.22, z + 0.75], [0.05, 0.03, 0.025], WOOD, "b");
      f.box([x - 0.62, FLOOR + 0.62, z - 0.72], [x - 0.35, FLOOR + 0.72, z + 0.72], [0.05, 0.03, 0.025], WOOD);
      f.box([x - 0.6, FLOOR + 0.72, z - 0.68], [x - 0.42, FLOOR + 0.735, z + 0.68], [0.75, 0.72, 0.64], MATTE, "b");
      f.box([x - 1.2, FLOOR + 0.42, z - 0.35], [x - 0.85, FLOOR + 0.5, z + 0.35], gloss, MATTE);
      for (const s of [-1, 1])
        f.box([x - 1.12, FLOOR, z + s * 0.28 - 0.03], [x - 0.93, FLOOR + 0.42, z + s * 0.28 + 0.03], DARK, WOOD, "bt");
    }
    can(f, [0.2, FLOOR, -2.05], 0.19, 0.46, round, IRON, gloss);
    for (const [x, z] of [
      [0, 1.75],
      [-1.4, 1.35],
      [1.5, 1.35],
    ]) {
      f.beam([x, FLOOR, z], [x, FLOOR + 1.45, z], 0.025, 0.025, IRON, METAL);
      f.beam([x, FLOOR + 1.45, z], [x, FLOOR + 1.56, z - 0.16], 0.055, 0.055, IRON, METAL);
      can(f, [x, FLOOR, z], 0.15, 0.02, 8, IRON, IRON, METAL);
    }
    for (let k = 0; k < 4; k += 1)
      f.box(
        [-wide - 1.3, (k * FLOOR) / 4, 1.2 - k * 0.32],
        [-wide - 0.3, ((k + 1) * FLOOR) / 4, 2.6 - k * 0.32],
        LARCH,
        WOOD,
        "b",
      );
    return f;
  };
const tulips =
  (one: number[], two: number[]) =>
  (level: Level): Form => {
    const f = new Form(),
      long = 6,
      deep = 2.2,
      soil = [0.045, 0.032, 0.022],
      green = [0.06, 0.17, 0.045],
      cols = pick(level, 30, 20, 0),
      rows = pick(level, 11, 7, 0),
      roll = (k: number): number => grain(k, 0, 11.7);
    f.box([-long / 2, 0, -deep / 2], [long / 2, 0.07, deep / 2], soil, MATTE, "b");
    if (level === "far") {
      for (let k = 0; k < 12; k += 1)
        for (let q = 0; q < 3; q += 1) {
          const x = -long / 2 + (long * k) / 12,
            z = -deep / 2 + (deep * q) / 3;
          f.box(
            [x, 0.1, z],
            [x + long / 12, 0.4 + 0.08 * roll(k * 3 + q), z + deep / 3],
            tint(roll(k * 7 + q) < k / 12 ? two : one, 0.75 + 0.3 * roll(k + q * 5)),
            MATTE,
            "b",
          );
        }
      return f;
    }
    if (level === "near")
      f.box(
        [-long / 2 + 0.05, 0.07, -deep / 2 + 0.05],
        [long / 2 - 0.05, 0.27, deep / 2 - 0.05],
        tint(green, 0.75),
        MATTE,
        "b",
      );
    for (let k = 0; k < cols; k += 1)
      for (let q = 0; q < rows; q += 1) {
        const n = k * rows + q,
          x = -long / 2 + (long * (k + 0.2 + 0.6 * roll(n))) / cols,
          z = -deep / 2 + (deep * (q + 0.2 + 0.6 * roll(n + 0.4))) / rows,
          tall = 0.34 + 0.12 * roll(n + 0.7),
          a = roll(n + 0.2) * 3,
          c = Math.cos(a),
          s = Math.sin(a),
          tone = tint(roll(n + 0.9) < (k + 0.5) / cols ? two : one, 0.8 + 0.35 * roll(n + 0.1)),
          wide = pick(level, 0.045, 0.062, 0),
          top = tall + pick(level, 0.105, 0.115, 0),
          up = [0, 1, 0];
        const ring4 = (r: number, y: number, turn = 0): number[][] =>
            [0, 1, 2, 3].map((v) => [
              x + Math.cos(a + turn + (v * Math.PI) / 2) * r,
              y,
              z + Math.sin(a + turn + (v * Math.PI) / 2) * r,
            ]),
          low = ring4(wide * 0.45, tall),
          mid = ring4(wide, tall + 0.045),
          high = ring4(wide * 0.62, top);
        for (let v = 0; v < 4; v += 1) {
          const w = (v + 1) % 4,
            out = [Math.cos(a + ((v + 0.5) * Math.PI) / 2), 0.35, Math.sin(a + ((v + 0.5) * Math.PI) / 2)];
          if (level === "close") f.face([low[w], low[v], mid[v], mid[w]], tint(tone, 0.8), MATTE, out);
          f.face([mid[w], mid[v], high[v], high[w]], tone, MATTE, out);
        }
        f.face(
          [
            [x - c * 0.012, 0.05, z - s * 0.012],
            [x + c * 0.012, 0.05, z + s * 0.012],
            [x, tall + 0.01, z],
          ],
          green,
          LEAF,
          up,
        );
        for (const g of pick(level, [-1, 1], [1], []))
          f.face(
            [
              [x - s * 0.03, 0.05, z + c * 0.03],
              [x + s * 0.03, 0.05, z - c * 0.03],
              [x + g * c * 0.1, 0.24 + 0.08 * roll(n + g), z + g * s * 0.1],
            ],
            tint(green, 0.8 + 0.4 * roll(n + g * 0.3)),
            LEAF,
            up,
          );
      }
    return f;
  };
const SNOW = [0.8, 0.86, 0.92];
const snowBlock = (level: Level): Form => {
  const f = new Form(),
    n = pick(level, 40, 40, 12),
    fine = [
      [1.16, -0.12],
      [1.07, 0.05],
      [1.02, 0.13],
      [1.0, 0.24],
      [0.99, 0.36],
      [0.965, 0.43],
      [0.92, 0.455],
      [0, 0.46],
    ],
    rows = pick(level, fine, fine, [
      [1.08, -0.12],
      [0.97, 0.45],
      [0, 0.46],
    ]);
  const at = ([r, h]: number[], k: number): number[] => {
    const a = (k / n) * Math.PI * 2,
      c = Math.cos(a),
      s = Math.sin(a),
      q = (Math.abs(c) ** 7 + Math.abs(s) ** 7) ** (-1 / 7) / 2,
      w = 1 + 0.025 * Math.sin(a * 5 + h * 9) * (r > 0.9 ? 1 : 0) + (h < 0.1 ? 0.035 * Math.sin(a * 3 + 1) : 0);
    return [c * q * r * w, h, s * q * r * w];
  };
  for (let j = 0; j + 1 < rows.length; j += 1)
    for (let k = 0; k < n; k += 1) {
      const [a, b, c, d] = [at(rows[j], k), at(rows[j], k + 1), at(rows[j + 1], k + 1), at(rows[j + 1], k)],
        out = [a[0] + b[0], (rows[j][0] - rows[j + 1][0]) * 4, a[2] + b[2]];
      f.face(rows[j + 1][0] ? [b, a, d, c] : [b, a, d], SNOW, MATTE, out);
    }
  return f;
};
export const shown = {
  tulips_red: tulips([0.5, 0.025, 0.02], [0.62, 0.1, 0.02]),
  tulips_pink: tulips([0.62, 0.16, 0.26], [0.72, 0.48, 0.5]),
  tulips_gold: tulips([0.7, 0.42, 0.02], [0.66, 0.18, 0.02]),
  tulips_white: tulips([0.76, 0.74, 0.64], [0.72, 0.52, 0.1]),
  tulips_dark: tulips([0.13, 0.02, 0.1], [0.42, 0.1, 0.34]),
  snow_block: snowBlock,
  stage_blue: stage(BLUE),
  stage_red: stage(RED),
  bunting_16: bunting(16),
  bunting_17: bunting(17),
  bunting_18: bunting(18),
  bunting_19: bunting(19),
  bunting_20: bunting(20),
  bunting_red_16: bunting(16, FLAGS),
  bunting_red_17: bunting(17, FLAGS),
  bunting_red_18: bunting(18, FLAGS),
  bunting_red_19: bunting(19, FLAGS),
  bunting_red_20: bunting(20, FLAGS),
  stand_pastry: stand(RED, "PASTRY", pastry),
  stand_lemonade: stand([0.62, 0.4, 0.03], "LEMONADE", lemonade),
  stand_welcome: stand(BLUE, "WELCOME", shirts),
  ribs_red: ribs(RED),
  ribs_green: ribs(GREEN),
  ribs_blue: ribs(BLUE),
  ribs_gold: ribs(GOLD),
  lights_16: string(16),
  lights_17: string(17),
  lights_18: string(18),
  lights_19: string(19),
  lights_20: string(20),
  lit_gate: (level: Level): Form => {
    const f = new Form(),
      n = pick(level, 14, 9, 6),
      wide = 2,
      low = 1.8;
    for (let h = 0; h < 5; h += 1) {
      const z = (h - 2) * 1.5,
        line = [
          [-wide, 0, z],
          ...Array.from({ length: n + 1 }, (_, k) => {
            const a = Math.PI * (1 - k / n);
            return [Math.cos(a) * wide, low + Math.sin(a) * wide, z];
          }),
          [wide, 0, z],
        ];
      path(f, line, 0.07, 0.13, h % 2 ? LARCH : DARK);
      const many = pick(level, 44, 24, 12),
        long = low * 2 + Math.PI * wide;
      for (let k = 0; k < many; k += 1) {
        const s = ((k + 0.5) / many) * long,
          a = Math.PI - (s - low) / wide,
          [x, y] =
            s < low ? [-wide, s] : s > long - low ? [wide, long - s] : [Math.cos(a) * wide, low + Math.sin(a) * wide],
          l = Math.hypot(x, Math.max(0, y - low)) || 1;
        bulb(f, [x - (x / l) * 0.1, y - (Math.max(0, y - low) / l) * 0.1, z], pick(level, 0.034, 0.045, 0.075));
      }
    }
    return f;
  },
  lit_star: (level: Level): Form => {
    const f = new Form(),
      mid = [0, 2.1, 0],
      base = 0.5,
      ways: number[][] = [];
    for (const x of [-1, 0, 1])
      for (const y of [-1, 0, 1])
        for (const z of [-1, 0, 1])
          if (x || y || z) {
            const l = Math.hypot(x, y, z);
            ways.push([x / l, y / l, z / l]);
          }
    for (const [k, d] of ways.entries()) {
      const long =
          (Math.abs(d[1]) < 0.1 && (Math.abs(d[0]) > 0.99 || Math.abs(d[2]) > 0.99)) || Math.abs(d[1]) > 0.99
            ? 1.3
            : 1.02,
        side = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [d[2], 0, -d[0]].map((v) => v / Math.hypot(d[0], d[2])),
        top = [d[1] * side[2] - d[2] * side[1], d[2] * side[0] - d[0] * side[2], d[0] * side[1] - d[1] * side[0]],
        foot = ring(4, (a) =>
          mid.map((v, q) => v + d[q] * base * 0.82 + (side[q] * Math.cos(a) + top[q] * Math.sin(a)) * 0.25),
        ),
        tip = mid.map((v, q) => v + d[q] * long);
      for (let q = 0; q < 4; q += 1)
        f.face([foot[q], foot[(q + 1) % 4], tip], (k + q) % 2 ? PALE : [0.86, 0.56, 0.26], GLOW);
    }
    for (const [x, z] of [
      [-0.6, -0.35],
      [0.6, -0.35],
      [0, 0.7],
    ])
      f.beam([x, 0, z], [x * 0.12, 1.3, z * 0.12], 0.07, 0.07, DARK);
    return f;
  },
  lit_balls: (level: Level): Form => {
    const f = new Form();
    for (const [x, z, r] of [
      [-0.75, 0, 1.15],
      [1.05, 0.35, 0.72],
      [0.35, 1.25, 0.45],
    ]) {
      const n = pick(level, 20, 12, 8),
        hoops = pick(level, 9, 6, 4),
        mid = [x, r + 0.02, z];
      for (let h = 0; h < hoops; h += 1) {
        const tilt = (h / hoops) * Math.PI,
          lean = 0.5 + 0.9 * ((h * 0.618) % 1),
          at = (a: number): number[] => {
            const u = Math.cos(a) * r,
              v = Math.sin(a) * r,
              y = v * Math.sin(lean),
              w = v * Math.cos(lean);
            return [
              mid[0] + u * Math.cos(tilt) - w * Math.sin(tilt),
              mid[1] + y,
              mid[2] + u * Math.sin(tilt) + w * Math.cos(tilt),
            ];
          };
        path(f, [...ring(n, at), at(0)], 0.035 * r + 0.012, 0.035 * r + 0.012, h % 2 ? LARCH : DARK);
        if (level !== "far")
          for (const p of ring(pick(level, 14, 7, 0), (a) => at(a + 0.2)))
            bulb(
              f,
              p.map((v, q) => mid[q] + (v - mid[q]) * 0.95),
              0.03,
            );
      }
      globe(f, mid, r * 0.46, pick(level, 12, 8, 5));
    }
    return f;
  },
  lit_tree: (level: Level): Form => {
    const f = new Form(),
      high = 8.6,
      wide = 2.3,
      from = 0.7,
      tiers = pick(level, 15, 9, 5),
      round = pick(level, 26, 15, 8);
    f.beam([0, 0, 0], [0, high - 0.5, 0], 0.26, 0.26, DARK);
    f.box([-0.75, 0, -0.75], [0.75, 0.55, 0.75], LARCH, WOOD, "b");
    for (let t = 0; t < tiers; t += 1) {
      const u = t / tiers,
        y = from + (high - from - 0.3) * u,
        r = wide * (1 - u) ** 0.9 + 0.16,
        drop = 0.34 + 0.5 * (1 - u),
        rise = ((high - from) / tiers) * 1.45;
      for (const [k, a] of ring(round, (v) => v + t * 0.7).entries()) {
        const luck = Math.abs(Math.sin(t * 12.9 + k * 78.2)),
          out = r * (0.84 + 0.26 * luck),
          half = (Math.PI / round) * 1.35,
          c = FIR[(t + k) % 3].map((v) => v * (0.8 + 0.5 * luck)),
          p = (b: number, q: number, h: number): number[] => [Math.cos(b) * q, h, Math.sin(b) * q];
        f.face(
          [
            p(a, 0.1, y + rise),
            p(a + half, out * 0.72, y + 0.06),
            p(a, out, y - drop * 0.55),
            p(a - half, out * 0.72, y + 0.06),
          ],
          c,
          LEAF,
          [Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8],
        );
      }
    }
    const many = pick(level, 260, 120, 44);
    for (let k = 0; k < many; k += 1) {
      const u = 1 - Math.sqrt(1 - (k + 0.5) / many),
        a = k * 2.399,
        r = wide * (1 - u) ** 0.9 + 0.12;
      bulb(
        f,
        [Math.cos(a) * r, from + (high - from - 0.4) * u + 0.05, Math.sin(a) * r],
        pick(level, 0.042, 0.058, 0.1),
        k % 5 ? WARM : [0.95, 0.42, 0.2],
      );
    }
    for (let k = 0; k < 6; k += 1) {
      const a = (k * Math.PI) / 3,
        b = a + Math.PI / 6,
        c = a - Math.PI / 6;
      f.face(
        [
          [Math.sin(c) * 0.12, high + Math.cos(c) * 0.12, 0],
          [Math.sin(a) * 0.36, high + Math.cos(a) * 0.36, 0],
          [Math.sin(b) * 0.12, high + Math.cos(b) * 0.12, 0],
          [0, high, 0.09],
        ],
        PALE,
        GLOW,
      );
    }
    return f;
  },
};
