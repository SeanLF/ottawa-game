import type { Level } from "./rows.ts";

export const MATTE = 0,
  METAL = 2,
  WOOD = 3,
  GLOW = 5,
  LEAF = 9;
const FALLING = 9.25,
  GLASS = 10;
export const LARCH = [0.44, 0.27, 0.13];
const DARK = [0.24, 0.14, 0.08],
  PALE = [0.52, 0.38, 0.22],
  SOIL = [0.05, 0.034, 0.024];
const GREENS = [
    [0.1, 0.21, 0.05],
    [0.16, 0.28, 0.07],
    [0.07, 0.16, 0.06],
    [0.24, 0.32, 0.1],
  ],
  BLOOMS = [
    [0.72, 0.42, 0.05],
    [0.58, 0.1, 0.09],
    [0.66, 0.6, 0.5],
    [0.36, 0.12, 0.34],
    [0.7, 0.24, 0.12],
  ];
export const dice = (seed: number): (() => number) => {
  let s = seed;
  return () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
};
export const cross = (a: number[], b: number[]): number[] => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ],
  less = (a: number[], b: number[]): number[] => a.map((v, k) => v - b[k]),
  unit = (a: number[]): number[] => {
    const l = Math.hypot(...a) || 1;
    return a.map((v) => v / l);
  },
  tint = (c: number[], k: number): number[] => c.map((v) => v * k);

export class Form {
  at: number[] = [];
  up: number[] = [];
  tone: number[] = [];
  index: number[] = [];
  face(
    points: number[][],
    colour: number[],
    look: number,
    normal: number[] | number[][] = unit(cross(less(points[1], points[0]), less(points.at(-1)!, points[0]))),
  ) {
    const o = this.at.length / 3;
    points.forEach((p, k) => {
      this.at.push(...p);
      const dir: number[] = typeof normal[0] === "number" ? (normal as number[]) : (normal as number[][])[k];
      this.up.push(...dir);
      this.tone.push(...colour, look / 10);
    });
    for (let k = 2; k < points.length; k += 1) this.index.push(o, o + k - 1, o + k);
  }
  box([x0, y0, z0]: number[], [x1, y1, z1]: number[], colour: number[], look: number, skip = "") {
    const c = (x: number, y: number, z: number): number[] => [x ? x1 : x0, y ? y1 : y0, z ? z1 : z0];
    const faces: [string, number[][]][] = [
      ["e", [c(1, 0, 1), c(1, 0, 0), c(1, 1, 0), c(1, 1, 1)]],
      ["w", [c(0, 0, 0), c(0, 0, 1), c(0, 1, 1), c(0, 1, 0)]],
      ["t", [c(0, 1, 1), c(1, 1, 1), c(1, 1, 0), c(0, 1, 0)]],
      ["b", [c(0, 0, 0), c(1, 0, 0), c(1, 0, 1), c(0, 0, 1)]],
      ["s", [c(0, 0, 1), c(1, 0, 1), c(1, 1, 1), c(0, 1, 1)]],
      ["n", [c(1, 0, 0), c(0, 0, 0), c(0, 1, 0), c(1, 1, 0)]],
    ];
    for (const [name, q] of faces) if (!skip.includes(name)) this.face(q, colour, look);
  }
  beam(a: number[], b: number[], wide: number, tall: number, colour: number[], look = WOOD) {
    const d = unit(less(b, a)),
      side = unit(cross(Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], d)),
      top = cross(d, side),
      p = (o: number[], s: number, u: number): number[] =>
        o.map((v, k) => v + (side[k] * s * wide) / 2 + (top[k] * u * tall) / 2);
    for (const [s0, u0, s1, u1] of [
      [-1, 1, 1, 1],
      [1, 1, 1, -1],
      [1, -1, -1, -1],
      [-1, -1, -1, 1],
    ])
      this.face([p(a, s0, u0), p(b, s0, u0), p(b, s1, u1), p(a, s1, u1)], colour, look);
    this.face([p(a, -1, -1), p(a, -1, 1), p(a, 1, 1), p(a, 1, -1)], colour, look);
    this.face([p(b, 1, -1), p(b, 1, 1), p(b, -1, 1), p(b, -1, -1)], colour, look);
  }
  leaf(roll: () => number, spot: number[], out: number[], size: number, colour: number[], look = LEAF) {
    const way = unit(out.map((v) => v + (roll() - 0.5) * 1.5)),
      side = unit(cross(way, [roll() - 0.5, roll() - 0.5, roll() - 0.5])),
      tip = spot.map((v, k) => v + way[k] * size),
      half = (s: number): number[] => spot.map((v, k) => v + way[k] * size * 0.45 + side[k] * size * 0.34 * s),
      n = unit(out.map((v, k) => v + (k === 1 ? 0.7 : 0)));
    this.face([spot, half(1), tip, half(-1)], tint(colour, 0.75 + roll() * 0.5), look, n);
  }
  crown(
    roll: () => number,
    [x, y, z]: number[],
    [rx, ry, rz]: number[],
    many: number,
    size: number,
    colours: number[][],
    look = FALLING,
  ) {
    for (let k = 0; k < many; k += 1) {
      const a = roll() * Math.PI * 2,
        h = roll() * 2 - 1,
        r = Math.sqrt(1 - h * h),
        out = [Math.cos(a) * r, h, Math.sin(a) * r],
        deep = 0.62 + 0.38 * Math.sqrt(roll());
      this.leaf(
        roll,
        [x + out[0] * rx * deep, y + out[1] * ry * deep, z + out[2] * rz * deep],
        out,
        size * (0.8 + roll() * 0.5),
        tint(colours[Math.floor(roll() * colours.length)], 0.62 + 0.42 * (h * 0.5 + 0.5)),
        look,
      );
    }
  }
}
const crate = (f: Form, w: number, d: number, h: number, boards: number, colour = LARCH) => {
  for (const s of [-1, 1])
    for (let k = 0; k < boards; k += 1) {
      const y0 = (h * k) / boards + 0.005,
        y1 = (h * (k + 1)) / boards - 0.005;
      f.box(
        [-w / 2, y0, (s * d) / 2 - 0.02],
        [w / 2, y1, (s * d) / 2 + 0.02],
        tint(colour, 0.9 + 0.2 * (k % 2)),
        WOOD,
        "b",
      );
      f.box(
        [(s * w) / 2 - 0.02, y0, -d / 2],
        [(s * w) / 2 + 0.02, y1, d / 2],
        tint(colour, 0.95 - 0.15 * (k % 2)),
        WOOD,
        "b",
      );
    }
  f.face(
    [
      [-w / 2, h - 0.06, d / 2],
      [w / 2, h - 0.06, d / 2],
      [w / 2, h - 0.06, -d / 2],
      [-w / 2, h - 0.06, -d / 2],
    ],
    SOIL,
    MATTE,
  );
};
const gable = (
  f: Form,
  w: number,
  d: number,
  wall: number,
  ridge: number,
  over: number,
  colour: number[],
  look: number,
  thick = 0.09,
) => {
  for (const s of [-1, 1]) {
    const run = d / 2,
      out = over * s,
      y = (z: number): number => ridge - ((ridge - wall) * Math.abs(z)) / run,
      z1 = run * s + out,
      p = [
        [-w / 2 - over, ridge, 0],
        [w / 2 + over, ridge, 0],
        [w / 2 + over, y(z1), z1],
        [-w / 2 - over, y(z1), z1],
      ],
      q = p.map(([a, b, c]) => [a, b - thick, c]);
    f.face(s > 0 ? [p[3], p[2], p[1], p[0]] : p, colour, look);
    f.face(s > 0 ? q : [...q].reverse(), PALE, WOOD);
    f.face([q[3], q[2], p[2], p[3]], LARCH, WOOD);
    for (const [a, b] of [
      [0, 3],
      [2, 1],
    ])
      f.face([q[a], q[b], p[b], p[a]], LARCH, WOOD);
  }
};
export const pick = (level: Level, close: number, near: number, far?: number): number =>
  level === "close" ? close : level === "near" ? near : far!;

export const made = {
  roof_border: (level: Level) => {
    const f = new Form(),
      roll = dice(71),
      many = pick(level, 420, 120, 26),
      size = pick(level, 0.2, 0.34, 0.62);
    crate(f, 4, 1.3, 0.48, pick(level, 3, 1, 1));
    for (let k = 0; k < many; k += 1) {
      const x = (roll() - 0.5) * 3.8,
        z = (roll() - 0.5) * 1.1,
        tall = 0.12 + 0.3 * Math.abs(Math.sin(x * 2.1 + 1)) + 0.1 * roll();
      f.leaf(
        roll,
        [x, 0.44 + tall * 0.5 * roll(), z],
        [(roll() - 0.5) * 0.9, 1, (roll() - 0.5) * 0.9 + z * 0.5],
        size * (0.7 + tall),
        GREENS[Math.floor((x + 2) * 1.3 + roll()) % 4],
      );
    }
    for (let k = 0; k < pick(level, 90, 34, 8); k += 1) {
      const x = (roll() - 0.5) * 3.7,
        z = (roll() - 0.5) * 1.1,
        y = 0.62 + 0.3 * Math.abs(Math.sin(x * 2.1 + 1)) * roll(),
        r = pick(level, 0.05, 0.075, 0.13),
        c = BLOOMS[Math.floor((x + 2) * 1.25) % 5];
      f.face(
        [
          [x - r, y, z],
          [x, y + r * 0.4, z + r],
          [x + r, y, z],
          [x, y + r * 0.4, z - r],
        ],
        tint(c, 0.8 + 0.4 * roll()),
        FALLING,
        [0, 1, 0],
      );
    }
    return f;
  },
  roof_shrub: (level: Level) => {
    const f = new Form(),
      roll = dice(29),
      stem = [0.3, 0.25, 0.2];
    crate(f, 1.5, 1.5, 0.55, pick(level, 4, 1, 1));
    const arms = [
      [0.55, 2.35, 0.2],
      [-0.5, 2.6, -0.25],
      [0.1, 3.15, -0.45],
      [-0.15, 2.2, 0.6],
    ];
    for (const [x, y, z] of arms)
      if (level !== "far") {
        f.beam([x * 0.12, 0.45, z * 0.12], [x * 0.5, y * 0.6, z * 0.5], 0.08, 0.08, stem);
        f.beam([x * 0.5, y * 0.6, z * 0.5], [x, y, z], 0.05, 0.05, stem);
      }
    if (level === "far") f.beam([0, 0.45, 0], [0, 2.2, 0], 0.13, 0.13, stem);
    for (const [k, [x, y, z]] of arms.entries())
      f.crown(
        roll,
        [x, y + 0.1, z],
        [0.85 - 0.08 * k, 0.68, 0.85 - 0.08 * k],
        pick(level, 230, 72, 13),
        pick(level, 0.24, 0.42, 0.85),
        [GREENS[0], GREENS[1], GREENS[1], GREENS[3]],
      );
    if (level !== "far")
      for (let k = 0; k < pick(level, 60, 20, 0); k += 1)
        f.leaf(roll, [(roll() - 0.5) * 1.3, 0.48, (roll() - 0.5) * 1.3], [0, 1, 0], 0.26, GREENS[2]);
    return f;
  },
  roof_path: (level: Level) => {
    const f = new Form(),
      n = pick(level, 54, 16, 1),
      roll = dice(5);
    for (let k = 0; k < n; k += 1)
      f.box(
        [-4 + (8 * k) / n + 0.006, 0, -0.75],
        [-4 + (8 * (k + 1)) / n - 0.006, 0.06, 0.75],
        tint(PALE, 0.8 + 0.3 * roll()),
        WOOD,
        level === "far" ? "bew" : "b",
      );
    return f;
  },
  stair_house: (level: Level) => {
    const f = new Form(),
      n = pick(level, 16, 8, 1),
      roll = dice(13),
      w = 4.4,
      d = 3.2,
      h = 2.5;
    for (const s of [-1, 1])
      for (let k = 0; k < n; k += 1) {
        const x0 = -w / 2 + (w * k) / n + 0.006,
          x1 = -w / 2 + (w * (k + 1)) / n - 0.006,
          c = tint(DARK, 0.85 + 0.35 * roll());
        if (s < 0 || x1 < -0.55 || x0 > 0.55 || level === "far")
          f.box([x0, 0, (s * d) / 2 - 0.03], [x1, h, (s * d) / 2 + 0.03], c, WOOD, "bt");
      }
    for (const s of [-1, 1])
      for (let k = 0; k < Math.ceil(n * 0.7); k += 1) {
        const m = Math.ceil(n * 0.7),
          at = (q: number): number => -d / 2 + (d * q) / m,
          top = (z: number): number => h + 1.05 * (1 - Math.abs(z) / (d / 2));
        f.face(
          [
            [(s * w) / 2, 0, at(k)],
            [(s * w) / 2, 0, at(k + 1)],
            [(s * w) / 2, top(at(k + 1)), at(k + 1)],
            [(s * w) / 2, top(at(k)), at(k)],
          ][s > 0 ? "reverse" : "slice"](),
          tint(DARK, 0.85 + 0.35 * roll()),
          WOOD,
        );
      }
    gable(f, w, d, h, h + 1.05, 0.35, [0.12, 0.2, 0.06], LEAF, 0.16);
    if (level !== "far") {
      f.box([-0.62, 0, d / 2 - 0.05], [0.62, 2.2, d / 2 - 0.02], tint(LARCH, 0.75), WOOD, "n");
      f.box([-0.5, 0.05, d / 2 - 0.02], [0.5, 2.1, d / 2 + 0.02], [0.06, 0.2, 0.18], WOOD, "n");
      f.box([-0.3, 1.1, d / 2 + 0.02], [0.3, 1.9, d / 2 + 0.03], [0.3, 0.3, 0.3], GLASS, "n");
      f.box([0.36, 0.98, d / 2 + 0.02], [0.41, 1.16, d / 2 + 0.07], [0.5, 0.36, 0.14], METAL, "n");
      f.box([-0.9, 0, d / 2 + 0.02], [0.9, 0.05, d / 2 + 1.1], tint(PALE, 0.9), WOOD, "bn");
      f.box([0.78, 1.85, d / 2 + 0.03], [0.92, 2.08, d / 2 + 0.17], [0.9, 0.72, 0.42], GLOW, "n");
      for (let k = 0; k < pick(level, 200, 60, 0); k += 1) {
        const z = (roll() - 0.5) * (d + 0.5),
          x = (roll() - 0.5) * (w + 0.4);
        f.leaf(
          roll,
          [x, h + 1.05 * (1 - Math.abs(z) / (d / 2)) - 0.02, z],
          [0, 1, z * 0.3],
          pick(level, 0.2, 0.36, 0),
          GREENS[Math.floor(roll() * 4)],
        );
      }
    }
    return f;
  },
  glasshouse: (level: Level) => {
    const f = new Form(),
      w = 8,
      d = 4.2,
      low1 = 0.6,
      wall = 2.1,
      ridge = 3.5,
      n = pick(level, 10, 5, 0),
      post = pick(level, 0.07, 0.09, 0.12),
      clear = [0.3, 0.3, 0.3];
    f.box([-w / 2, 0, -d / 2], [w / 2, low1, d / 2], LARCH, WOOD, "bt");
    for (const s of [-1, 1]) {
      const z = (s * d) / 2,
        side = (q: number[][]): number[][] => (s > 0 ? q : [...q].reverse());
      f.face(
        side([
          [-w / 2, low1, z],
          [w / 2, low1, z],
          [w / 2, wall, z],
          [-w / 2, wall, z],
        ]),
        clear,
        GLASS,
      );
      f.face(
        side([
          [-w / 2, wall, z],
          [w / 2, wall, z],
          [w / 2, ridge, 0],
          [-w / 2, ridge, 0],
        ]),
        clear,
        GLASS,
      );
      f.face(
        s > 0
          ? [
              [w / 2, low1, d / 2],
              [w / 2, low1, -d / 2],
              [w / 2, wall, -d / 2],
              [w / 2, ridge, 0],
              [w / 2, wall, d / 2],
            ]
          : [
              [-w / 2, low1, -d / 2],
              [-w / 2, low1, d / 2],
              [-w / 2, wall, d / 2],
              [-w / 2, ridge, 0],
              [-w / 2, wall, -d / 2],
            ],
        clear,
        GLASS,
        [s, 0, 0],
      );
      for (let k = 0; k <= n && n; k += 1) {
        const x = -w / 2 + (w * k) / n;
        f.beam([x, low1, z], [x, wall, z], post, post, PALE);
        f.beam([x, wall, z], [x, ridge, 0], post, post, PALE);
      }
      f.beam([-w / 2 - 0.05, wall, z], [w / 2 + 0.05, wall, z], post * 1.3, post * 1.3, PALE);
      f.beam([-w / 2, low1, z], [w / 2, low1, z], post * 1.3, post, PALE);
      if (level !== "far")
        for (const q of [-0.5, 0, 0.5])
          f.beam(
            [(s * w) / 2, low1, q * d * 0.5],
            [(s * w) / 2, wall + (ridge - wall) * (1 - Math.abs(q)), q * d * 0.5],
            post,
            post,
            PALE,
          );
    }
    f.beam([-w / 2 - 0.1, ridge + 0.03, 0], [w / 2 + 0.1, ridge + 0.03, 0], post * 1.5, post * 1.5, PALE);
    if (level !== "far") {
      f.box([w / 2 - 0.01, 0, -0.55], [w / 2 + 0.05, 2.15, -0.45], PALE, WOOD, "b");
      f.box([w / 2 - 0.01, 0, 0.45], [w / 2 + 0.05, 2.15, 0.55], PALE, WOOD, "b");
      f.box([w / 2 - 0.01, 2.05, -0.55], [w / 2 + 0.05, 2.15, 0.55], PALE, WOOD);
      f.box([w / 2, 0, -0.45], [w / 2 + 0.03, 0.75, 0.45], [0.06, 0.2, 0.18], WOOD, "bw");
    }
    return f;
  },
  roof_pergola: (level: Level) => {
    const f = new Form(),
      roll = dice(91),
      w = 5.2,
      d = 3.4,
      h = 2.5;
    for (const x of [-w / 2, 0, w / 2])
      for (const z of [-d / 2, d / 2]) f.box([x - 0.07, 0, z - 0.07], [x + 0.07, h, z + 0.07], LARCH, WOOD, "bt");
    for (const z of [-d / 2, d / 2])
      f.box([-w / 2 - 0.35, h, z - 0.05], [w / 2 + 0.35, h + 0.18, z + 0.05], LARCH, WOOD);
    for (let k = 0, n = pick(level, 12, 7, 0); k < n; k += 1) {
      const x = -w / 2 + (w * k) / (n - 1);
      f.box([x - 0.03, h + 0.18, -d / 2 - 0.35], [x + 0.03, h + 0.3, d / 2 + 0.35], PALE, WOOD);
    }
    for (let k = 0, n = pick(level, 420, 120, 26); k < n; k += 1) {
      const x = (roll() - 0.62) * w * 1.05,
        z = (roll() - 0.5) * d * 1.15;
      f.leaf(
        roll,
        [x, h + 0.28 - 0.5 * roll() ** 3, z],
        [(roll() - 0.5) * 0.8, 0.8, (roll() - 0.5) * 0.8],
        pick(level, 0.26, 0.46, 1),
        GREENS[Math.floor(roll() * 4)],
        FALLING,
      );
    }
    if (level !== "far")
      for (const s of [-1, 1]) {
        f.box([-1.9, 0.4, s * 1.25 - 0.22], [1.9, 0.46, s * 1.25 + 0.22], PALE, WOOD);
        for (const x of [-1.7, 1.7])
          f.box([x - 0.05, 0, s * 1.25 - 0.18], [x + 0.05, 0.4, s * 1.25 + 0.18], LARCH, WOOD, "bt");
      }
    f.box([-1.3, 0.7, -0.42], [1.3, 0.76, 0.42], LARCH, WOOD);
    if (level !== "far") for (const x of [-1, 1]) f.box([x - 0.05, 0, -0.3], [x + 0.05, 0.7, 0.3], DARK, WOOD, "bt");
    return f;
  },
  sentry_hut: (level: Level) => {
    const f = new Form(),
      W = 0.58,
      D = 0.52,
      H = 1.95,
      RIDGE = 2.68,
      OPEN = 0.4,
      SPRING = 1.3,
      TOP = 2.28,
      GREY = [0.185, 0.16, 0.142],
      INSIDE = [0.125, 0.108, 0.098],
      LIGHT = [0.5, 0.415, 0.36],
      SHINGLE = [0.13, 0.118, 0.108],
      n = pick(level, 14, 6, 2);
    const gableAt = (x: number): number => RIDGE - ((RIDGE - H) * Math.abs(x)) / W,
      archAt = (x: number): number =>
        SPRING + (TOP - SPRING) * Math.sin(Math.acos(Math.min(1, Math.abs(x) / OPEN))) ** 1.15,
      wall = (points: number[][], normal: number[], tone = GREY) => f.face(points, tone, WOOD, normal);
    for (const s of [-1, 1]) {
      const [a, b] = s < 0 ? [-W, -OPEN] : [OPEN, W];
      wall(
        [
          [a, 0, D],
          [b, 0, D],
          [b, gableAt(b), D],
          [a, gableAt(a), D],
        ],
        [0, 0, 1],
      );
      wall(
        s > 0
          ? [
              [W, 0, D],
              [W, 0, -D],
              [W, H, -D],
              [W, H, D],
            ]
          : [
              [-W, 0, -D],
              [-W, 0, D],
              [-W, H, D],
              [-W, H, -D],
            ],
        [s, 0, 0],
      );
      const u = OPEN + 0.09;
      wall(
        s > 0
          ? [
              [u, 0, -D + 0.05],
              [u, 0, D - 0.06],
              [u, H, D - 0.06],
              [u, H, -D + 0.05],
            ]
          : [
              [-u, 0, D - 0.06],
              [-u, 0, -D + 0.05],
              [-u, H, -D + 0.05],
              [-u, H, D - 0.06],
            ],
        [-s, 0, 0],
        INSIDE,
      );
      wall(
        s > 0
          ? [
              [OPEN, 0, D - 0.07],
              [OPEN, 0, D],
              [OPEN, SPRING, D],
              [OPEN, SPRING, D - 0.07],
            ]
          : [
              [-OPEN, 0, D],
              [-OPEN, 0, D - 0.07],
              [-OPEN, SPRING, D - 0.07],
              [-OPEN, SPRING, D],
            ],
        [-s, 0, 0],
        LIGHT,
      );
      if (level !== "far")
        for (let k = 0; k < 9; k += 1) {
          const y = 0.06 + k * 0.205,
            long = k % 2 ? 0.13 : 0.21;
          f.box(
            s > 0 ? [W, y, -long] : [-W - 0.012, y, -long],
            s > 0 ? [W + 0.012, y + 0.2, long] : [-W, y + 0.2, long],
            tint(LIGHT, 0.94 + 0.05 * (k % 3)),
            WOOD,
            s > 0 ? "wtb" : "etb",
          );
        }
    }
    for (let k = 0; k < n; k += 1) {
      const a = -OPEN + (2 * OPEN * k) / n,
        b = -OPEN + (2 * OPEN * (k + 1)) / n,
        ya = archAt(a),
        yb = archAt(b),
        l = Math.hypot(b - a, yb - ya);
      wall(
        [
          [a, ya, D],
          [b, yb, D],
          [b, gableAt(b), D],
          [a, gableAt(a), D],
        ],
        [0, 0, 1],
      );
      wall(
        [
          [a, ya, D - 0.07],
          [b, yb, D - 0.07],
          [b, yb, D],
          [a, ya, D],
        ],
        [(yb - ya) / l, -(b - a) / l, 0],
        LIGHT,
      );
    }
    wall(
      [
        [W, 0, -D],
        [-W, 0, -D],
        [-W, H, -D],
        [0, RIDGE, -D],
        [W, H, -D],
      ],
      [0, 0, -1],
    );
    wall(
      [
        [-W, 0, -D + 0.05],
        [W, 0, -D + 0.05],
        [W, H, -D + 0.05],
        [0, RIDGE, -D + 0.05],
        [-W, H, -D + 0.05],
      ],
      [0, 0, 1],
      INSIDE,
    );
    f.face(
      [
        [-W, 0.03, D],
        [W, 0.03, D],
        [W, 0.03, -D],
        [-W, 0.03, -D],
      ],
      INSIDE,
      WOOD,
      [0, 1, 0],
    );
    if (level !== "far")
      for (const y of [0.62, 1.28, 1.92])
        f.box([-OPEN - 0.08, y, -D + 0.05], [OPEN + 0.08, y + 0.022, -D + 0.062], tint(INSIDE, 0.6), WOOD, "bw");
    const OVER = 0.1,
      slope = (RIDGE - H) / W,
      rows = pick(level, 6, 3, 1),
      long = W + OVER,
      z0 = -D - 0.07,
      z1 = D + 0.09;
    for (const s of [-1, 1]) {
      const up = unit([s * slope, 1, 0]),
        at = (t: number, lift: number): number[] => [
          s * long * t + up[0] * lift,
          RIDGE - slope * long * t + up[1] * lift + 0.01,
        ];
      for (let k = 0; k < rows; k += 1) {
        const [xa, ya] = at(k / rows, 0.03),
          [xb, yb] = at((k + 1) / rows, 0.052),
          [xc, yc] = at((k + 1) / rows, 0.03),
          tone = tint(SHINGLE, 0.88 + (0.14 * ((k * 7) % 3)) / 2);
        f.face(
          s > 0
            ? [
                [xa, ya, z1],
                [xb, yb, z1],
                [xb, yb, z0],
                [xa, ya, z0],
              ]
            : [
                [xa, ya, z0],
                [xb, yb, z0],
                [xb, yb, z1],
                [xa, ya, z1],
              ],
          tone,
          MATTE,
          up,
        );
        f.face(
          s > 0
            ? [
                [xb, yb, z1],
                [xc, yc, z1],
                [xc, yc, z0],
                [xb, yb, z0],
              ]
            : [
                [xb, yb, z0],
                [xc, yc, z0],
                [xc, yc, z1],
                [xb, yb, z1],
              ],
          tint(SHINGLE, 0.5),
          MATTE,
          [s, 0, 0],
        );
      }
      const [xa, ya] = at(0, 0.03),
        [xb, yb] = at(1, 0.03),
        [xc, yc] = at(1, -0.05),
        [xd, yd] = at(0, -0.05);
      for (const [z, w] of [
        [z1, 1],
        [z0, -1],
      ])
        f.face(
          s * w > 0
            ? [
                [xd, yd, z],
                [xc, yc, z],
                [xb, yb, z],
                [xa, ya, z],
              ]
            : [
                [xa, ya, z],
                [xb, yb, z],
                [xc, yc, z],
                [xd, yd, z],
              ],
          GREY,
          WOOD,
          [0, 0, w],
        );
      f.face(
        s > 0
          ? [
              [xc, yc, z1],
              [xd, yd, z1],
              [xd, yd, z0],
              [xc, yc, z0],
            ]
          : [
              [xc, yc, z0],
              [xd, yd, z0],
              [xd, yd, z1],
              [xc, yc, z1],
            ],
        tint(GREY, 0.7),
        WOOD,
        up.map((v) => -v),
      );
    }
    return f;
  },
};
