// @ts-nocheck
import { cross, dice, Form, GLOW, LARCH, MATTE, METAL, pick, tint, unit, WOOD } from "./made.ts";

/** Added to a look: this stands under a roof or is in use, so no snow lies on it. The skin knows the same number. */
export const DRY = 0.25;
const FIR = [
    [0.045, 0.115, 0.055],
    [0.06, 0.14, 0.05],
    [0.035, 0.09, 0.055],
    [0.085, 0.155, 0.075],
  ],
  CEDAR = [
    [0.12, 0.17, 0.04],
    [0.09, 0.14, 0.035],
  ],
  RED = [0.42, 0.025, 0.02],
  TWIG = [0.3, 0.045, 0.035],
  BIRCH = [0.66, 0.62, 0.55],
  TIN = [0.42, 0.43, 0.42],
  KRAFT = [0.46, 0.31, 0.17],
  BARK = [0.14, 0.09, 0.055],
  IRON = [0.035, 0.035, 0.038],
  CREAM = [0.66, 0.58, 0.44];
const WOOL = [
    [0.5, 0.075, 0.06],
    [0.62, 0.36, 0.07],
    [0.07, 0.2, 0.27],
    [0.66, 0.6, 0.48],
    [0.13, 0.25, 0.16],
    [0.34, 0.12, 0.23],
    [0.55, 0.3, 0.22],
    [0.24, 0.26, 0.29],
  ],
  STRAW = [
    [0.62, 0.42, 0.14],
    [0.66, 0.56, 0.38],
    [0.48, 0.17, 0.09],
    [0.35, 0.22, 0.38],
    [0.66, 0.33, 0.2],
  ];
const TAU = Math.PI * 2,
  add = (a, b, k = 1) => a.map((v, n) => v + b[n] * k);

/** Things turned on a lathe and things made of thread and twigs, on top of what the roof gardens need. */
class Craft extends Form {
  constructor(level) {
    super();
    this.level = level;
  }
  /** Rings of [radius, height] round an axis through `at`; `flat` squeezes it along z, `tone` may give each face its own colour. */
  lathe(at, rings, sides, tone, look, { flat = 1, dir = [0, 1, 0] } = {}) {
    const up = unit(dir),
      side = unit(cross(Math.abs(up[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], up)),
      deep = cross(up, side),
      spot = ([r, h], k) => {
        const a = (k / sides) * TAU;
        return add(add(add(at, side, Math.cos(a) * r), deep, Math.sin(a) * r * flat), up, h);
      };
    for (let n = 0; n + 1 < rings.length; n += 1)
      for (let k = 0; k < sides; k += 1) {
        const [a, b] = [rings[n], rings[n + 1]],
          rise = [b[1] - a[1], a[0] - b[0]],
          out = (q) => {
            const w = (q / sides) * TAU;
            return unit(
              add(add(add([0, 0, 0], side, Math.cos(w) * rise[0]), deep, Math.sin(w) * rise[0]), up, rise[1]),
            );
          },
          p = [spot(a, k + 1), spot(a, k), spot(b, k), spot(b, k + 1)],
          ns = [out(k + 1), out(k), out(k), out(k + 1)],
          use = [0, 1, 2, 3].filter((q) => (q !== 0 || a[0] > 1e-4) && (q !== 3 || b[0] > 1e-4));
        this.face(
          use.map((q) => p[q]),
          typeof tone === "function" ? tone(n, k) : tone,
          look,
          use.map((q) => ns[q]),
        );
      }
  }
  ball(at, r, tone, look = MATTE + DRY, sides = pick(this.level, 7, 5, 4)) {
    const n = pick(this.level, 4, 3, 2);
    this.lathe(
      at,
      Array.from({ length: n + 1 }, (_, k) => [Math.sin((k / n) * Math.PI) * r, -Math.cos((k / n) * Math.PI) * r]),
      sides,
      tone,
      look,
    );
  }
  /** A twig of fir: needles in pairs on a stem, all in one plane. */
  sprig(roll, at, dir, long, wide, colour) {
    const way = unit(dir),
      side = unit(cross(way, [roll() - 0.5, roll() + 0.2, roll() - 0.5])),
      n = unit(cross(side, way)),
      up = n[1] < 0 ? n.map((v) => -v) : n,
      pairs = pick(this.level, 6, 2, 1);
    for (let k = 0; k < pairs; k += 1) {
      const t = (k + 0.15) / pairs,
        a = add(at, way, long * t),
        b = add(at, way, long * Math.min(1, t + 1.15 / pairs)),
        w = wide * (1 - 0.72 * t) * (0.85 + 0.3 * roll()),
        c = tint(colour, 0.7 + 0.6 * roll());
      for (const s of [-1, 1])
        this.face(
          [a, add(add(a, way, (long * 0.55) / pairs), side, s * w), add(b, side, s * w * 0.25)],
          c,
          MATTE + DRY,
          up,
        );
    }
    this.face(
      [
        add(at, way, long * 0.8),
        add(add(at, way, long * 0.86), side, wide * 0.16),
        add(at, way, long * 1.06),
        add(add(at, way, long * 0.86), side, -wide * 0.16),
      ],
      tint(colour, 1.25),
      MATTE + DRY,
      up,
    );
  }
  bucket([x, y, z], r, h, colour = TIN) {
    this.lathe(
      [x, y, z],
      [
        [r * 0.8, 0],
        [r, h],
        [r * 1.06, h],
        [r * 1.06, h - 0.012],
        [r * 0.95, h - 0.015],
        [r * 0.9, h * 0.72],
        [0, h * 0.72],
      ],
      pick(this.level, 14, 8, 5),
      (n) => (n === 5 ? [0.05, 0.05, 0.045] : colour),
      METAL + DRY,
    );
  }
  /** Boughs, twigs or stalks standing in a bucket, wide at the top. */
  sheaf(roll, at, many, tall, spread, make) {
    for (let k = 0; k < many; k += 1) {
      const a = (k + roll()) * 2.4,
        r = Math.sqrt((k + 0.5) / many),
        lean = [Math.cos(a) * r * spread, 1, Math.sin(a) * r * spread];
      make(add(at, [Math.cos(a) * r * 0.07, 0, Math.sin(a) * r * 0.07]), lean, tall * (0.75 + 0.35 * roll()), k);
    }
  }
  wreath(roll, at, r, tilt, greens, bow = RED) {
    const c = Math.cos(tilt),
      s = Math.sin(tilt),
      turn = (p) => add(at, [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]),
      way = (p) => [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c],
      many = pick(this.level, 64, 40, 18),
      leaf = pick(this.level, 0.036, 0.062, 0.09);
    for (let k = 0; k < many; k += 1) {
      const a = (k / many) * TAU,
        side = (k % 4) / 1.5 - 1,
        o = [Math.cos(a) * (r + side * 0.035), Math.sin(a) * (r + side * 0.035), -0.02 - 0.025 * (1 - side * side)],
        d = [-Math.sin(a) + Math.cos(a) * side * 0.75, Math.cos(a) + Math.sin(a) * side * 0.75, -0.35 - 0.3 * roll()];
      this.sprig(roll, turn(o), way(d), 0.15, leaf, greens[Math.floor(roll() * greens.length)]);
    }
    for (let k = 0; k < pick(this.level, 14, 7, 0); k += 1) {
      const a = roll() * TAU,
        q = r + (roll() - 0.5) * 0.06;
      this.ball(turn([Math.cos(a) * q, Math.sin(a) * q, -0.075]), 0.013, bow === RED ? RED : BARK, MATTE + DRY, 5);
    }
    if (this.level === "far") return;
    const knot = [0, -r, -0.085],
      flap = (x, y, w) =>
        this.face(
          [turn(knot), turn([knot[0] + x - w, knot[1] + y, -0.1]), turn([knot[0] + x + w, knot[1] + y - w, -0.075])],
          bow,
          MATTE + DRY,
          way([0, 0.3, -1]),
        );
    for (const m of [-1, 1]) {
      this.face(
        [
          turn(knot),
          turn([m * 0.05, -r + 0.05, -0.11]),
          turn([m * 0.105, -r + 0.03, -0.09]),
          turn([m * 0.095, -r - 0.025, -0.1]),
        ],
        bow,
        MATTE + DRY,
        way([0, 0.3, -1]),
      );
      flap(m * 0.045, -0.13, 0.018);
    }
  }
  /** A tin lantern with a candle: panes glow in the evening. */
  lantern([x, y, z], k = 1) {
    const w = 0.055 * k,
      h = 0.15 * k;
    this.box([x - w * 1.15, y, z - w * 1.15], [x + w * 1.15, y + 0.012 * k, z + w * 1.15], IRON, METAL + DRY);
    this.box(
      [x - w * 0.86, y + 0.012 * k, z - w * 0.86],
      [x + w * 0.86, y + h, z + w * 0.86],
      [0.4, 0.19, 0.05],
      GLOW + DRY,
      "tb",
    );
    if (this.level !== "far")
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          this.box(
            [x + a * w - 0.005 * k, y, z + b * w - 0.005 * k],
            [x + a * w + 0.005 * k, y + h, z + b * w + 0.005 * k],
            IRON,
            METAL + DRY,
            "tb",
          );
    this.lathe(
      [x, y + h, z],
      [
        [w * 1.6, 0],
        [w * 0.4, 0.05 * k],
        [w * 0.4, 0.07 * k],
        [0, 0.075 * k],
      ],
      4,
      IRON,
      METAL + DRY,
    );
  }
  /** Wool hanging over a line of points, so wide, with bands across it. */
  drape(points, wide, colour, band, [x0, z0, turn] = [0, 0, 0]) {
    const c = Math.cos(turn),
      s = Math.sin(turn),
      spot = ([z, y], m) => [x0 + m * wide * c + z * s, y, z0 - m * wide * s + z * c],
      n = points.length - 1;
    for (let k = 0; k < n; k += 1) {
      const tone = k === 1 || k === n - 2 ? band : k === 0 || k === n - 1 ? tint(colour, 0.9) : colour,
        a = points[k],
        b = points[k + 1];
      this.face([spot(a, -0.5), spot(a, 0.5), spot(b, 0.5), spot(b, -0.5)], tone, MATTE + DRY);
    }
  }
}

const greens = (level) => {
  const f = new Craft(level),
    roll = dice(811),
    n = (a, b, c) => pick(level, a, b, c);
  // front bench, 0.20 m high: buckets of boughs
  [-1.32, -0.68, -0.02, 0.64, 1.3].forEach((x, k) => {
    const at = [x, 0.2, -0.62],
      kind = k % 3 === 1 ? CEDAR : FIR;
    f.bucket(at, 0.15, 0.27, k % 2 ? TIN : [0.2, 0.21, 0.2]);
    f.sheaf(roll, add(at, [0, 0.2, 0]), n(22, 12, 5), 0.5, 0.75, (o, d, l) => {
      f.sprig(roll, o, d, l, 0.085, kind[Math.floor(roll() * kind.length)]);
      if (level !== "far")
        f.sprig(
          roll,
          add(o, unit(d), l * 0.45),
          add(d, [roll() - 0.5, 0, roll() - 0.5], 1.6),
          l * 0.5,
          0.06,
          kind[Math.floor(roll() * kind.length)],
        );
    });
  });
  // second, 0.42: red dogwood, birch, dried flowers in brown paper
  [-1.35, 0.12].forEach((x) => {
    f.bucket([x, 0.42, -0.26], 0.12, 0.25);
    f.sheaf(roll, [x, 0.6, -0.26], n(24, 12, 4), 0.62, 0.42, (o, d, l) =>
      f.beam(o, add(o, d, l), 0.009, 0.009, tint(TWIG, 0.8 + 0.6 * roll()), MATTE + DRY),
    );
  });
  f.bucket([1.36, 0.42, -0.26], 0.12, 0.25);
  f.sheaf(roll, [1.36, 0.6, -0.26], n(9, 5, 2), 0.6, 0.3, (o, d, l) =>
    f.beam(o, add(o, d, l), 0.022, 0.022, tint(BIRCH, 0.8 + 0.3 * roll()), WOOD + DRY),
  );
  [-0.92, -0.6, -0.28, 0.5, 0.78, 1.04].forEach((x, k) => {
    const at = [x, 0.42, -0.26],
      hue = STRAW[k % STRAW.length],
      lean = [(roll() - 0.5) * 0.3, 1, -0.25];
    f.lathe(
      at,
      [
        [0.025, 0],
        [0.085, 0.27],
        [0.075, 0.27],
      ],
      n(8, 6, 4),
      tint(KRAFT, 0.9 + 0.25 * roll()),
      MATTE + DRY,
      { dir: lean },
    );
    f.sheaf(roll, add(at, lean, 0.2), n(20, 9, 3), 0.2, 0.55, (o, d, l) => {
      const tip = add(o, add(d, lean, 0.4), l * 0.7),
        r = n(0.02, 0.03, 0.05);
      if (level === "close") f.beam(o, tip, 0.004, 0.004, [0.38, 0.3, 0.15], MATTE + DRY);
      f.lathe(
        tip,
        [
          [r * 0.4, -r * 0.5],
          [r, 0],
          [r * 0.6, r * 0.7],
          [0, r * 0.8],
        ],
        n(6, 5, 4),
        tint(hue, 0.75 + 0.5 * roll()),
        MATTE + DRY,
        { dir: d },
      );
    });
  });
  // third, 0.64: small firs in pots, a crate of cones, lanterns
  [-1.3, -0.86, 0.95, 1.36].forEach((x, k) => {
    const at = [x, 0.64, 0.1],
      tall = 0.42 + 0.12 * roll();
    f.lathe(
      at,
      [
        [0.06, 0],
        [0.085, 0.13],
        [0.075, 0.13],
        [0, 0.12],
      ],
      n(10, 7, 5),
      k % 2 ? [0.46, 0.2, 0.1] : KRAFT,
      MATTE + DRY,
    );
    f.beam(add(at, [0, 0.1, 0]), add(at, [0, 0.13 + tall, 0]), 0.014, 0.014, BARK, WOOD + DRY);
    for (let q = 0, m = n(44, 18, 7); q < m; q += 1) {
      const t = q / m,
        a = q * 2.4,
        w = 0.17 * (1 - t) + 0.02;
      f.sprig(
        roll,
        add(at, [0, 0.17 + tall * t * 0.95, 0]),
        [Math.cos(a), 0.25 + 0.5 * t, Math.sin(a)],
        w,
        w * 0.28,
        FIR[q % 4],
      );
    }
  });
  f.box([-0.52, 0.64, -0.03], [-0.02, 0.76, 0.23], LARCH, WOOD + DRY, "t");
  for (let k = 0; k < n(46, 18, 5); k += 1) {
    const at = [-0.48 + 0.42 * roll(), 0.76 + 0.03 * roll(), 0 + 0.2 * roll()];
    f.lathe(
      at,
      [
        [0.008, -0.03],
        [0.026, -0.008],
        [0.022, 0.012],
        [0, 0.034],
      ],
      n(6, 5, 4),
      tint(BARK, 1 + 0.9 * roll()),
      MATTE + DRY,
      { dir: [roll() - 0.5, roll(), roll() - 0.5] },
    );
  }
  [
    [0.2, 1.25],
    [0.42, 1],
    [0.6, 1.4],
  ].forEach(([x, k]) => f.lantern([x, 0.64, 0.1], k));
  // top, 0.93: wreaths leaning against the ribs
  [-1.28, -0.64, 0, 0.64, 1.28].forEach((x, k) =>
    f.wreath(roll, [x, 1.19, 0.44], 0.215, -0.14, k % 2 ? CEDAR.concat(FIR.slice(0, 2)) : FIR, k === 2 ? CREAM : RED),
  );
  return f;
};
const hot = (level) => {
  const f = new Craft(level),
    roll = dice(377),
    n = (a, b, c) => pick(level, a, b, c),
    top = 0.94,
    nut = [0.2, 0.075, 0.03];
  // chestnuts over embers
  const pan = [-1.08, top, -0.36];
  f.lathe(
    pan,
    [
      [0.27, 0],
      [0.3, 0.24],
      [0.27, 0.245],
      [0, 0.19],
    ],
    n(18, 10, 6),
    IRON,
    METAL + DRY,
  );
  f.lathe(
    add(pan, [0, 0.07, 0]),
    [
      [0.285, 0],
      [0.292, 0.06],
    ],
    n(18, 10, 6),
    (_, k) => (k % 3 ? [0.02, 0.008, 0.004] : [0.55, 0.12, 0.015]),
    GLOW + DRY,
  );
  f.lathe(
    add(pan, [0, 0.25, 0]),
    [
      [0.3, 0],
      [0.37, 0.05],
      [0.355, 0.05],
      [0.29, 0.012],
      [0, 0.012],
    ],
    n(20, 12, 7),
    IRON,
    METAL + DRY,
  );
  f.beam(add(pan, [0.34, 0.29, 0.02]), add(pan, [0.78, 0.36, 0.1]), 0.03, 0.02, BARK, WOOD + DRY);
  for (let k = 0; k < n(95, 42, 10); k += 1) {
    const a = k * 2.4,
      r = 0.27 * Math.sqrt((k + 0.5) / n(95, 42, 10));
    f.lathe(
      add(pan, [Math.cos(a) * r, 0.283 + 0.012 * roll(), Math.sin(a) * r]),
      [
        [0, -0.014],
        [0.02, 0],
        [0.012, 0.014],
        [0, 0.017],
      ],
      5,
      tint(nut, 0.8 + 0.7 * roll()),
      MATTE + DRY,
      { dir: [roll() - 0.5, 1, roll() - 0.5] },
    );
  }
  // paper cones of them, in a rack
  f.box([-0.62, top + 0.09, -0.64], [0.02, top + 0.105, -0.44], LARCH, WOOD + DRY);
  for (const x of [-0.61, 0]) f.box([x, top, -0.62], [x + 0.015, top + 0.09, -0.46], LARCH, WOOD + DRY);
  for (let k = 0; k < 5; k += 1) {
    const at = [-0.54 + 0.12 * k, top + 0.02, -0.54];
    f.lathe(
      at,
      [
        [0.004, 0],
        [0.047, 0.17],
      ],
      n(9, 6, 4),
      k % 2 ? CREAM : KRAFT,
      MATTE + DRY,
    );
    for (let q = 0; q < n(7, 4, 1); q += 1)
      f.lathe(
        add(at, [(roll() - 0.5) * 0.055, 0.165 + 0.02 * roll(), (roll() - 0.5) * 0.055]),
        [
          [0, -0.014],
          [0.019, 0],
          [0, 0.017],
        ],
        5,
        tint(nut, 0.8 + 0.7 * roll()),
        MATTE + DRY,
      );
  }
  // two enamel pots with ladles: cider and chocolate
  [
    [0.42, [0.44, 0.05, 0.04], [0.34, 0.14, 0.03]],
    [0.98, [0.05, 0.15, 0.22], [0.11, 0.045, 0.02]],
  ].forEach(([x, enamel, drink]) => {
    const at = [x, top, -0.42];
    f.lathe(
      at,
      [
        [0.17, 0],
        [0.205, 0.03],
        [0.205, 0.27],
        [0.215, 0.285],
        [0.195, 0.285],
        [0.19, 0.24],
        [0, 0.24],
      ],
      n(20, 12, 7),
      (k) => (k === 5 ? drink : k > 2 ? CREAM : enamel),
      MATTE + DRY,
    );
    for (const m of [-1, 1])
      f.box([x + m * 0.235 - 0.02, top + 0.2, -0.46], [x + m * 0.235 + 0.02, top + 0.222, -0.38], IRON, METAL + DRY);
    f.beam([x + 0.05, top + 0.22, -0.4], [x + 0.17, top + 0.5, -0.3], 0.012, 0.012, TIN, METAL + DRY);
  });
  // mugs, gingerbread, wood for the fire, lanterns
  for (let k = 0; k < 9; k += 1) {
    const at = [1.3 + 0.115 * (k % 3), top, -0.68 + 0.115 * Math.floor(k / 3)];
    f.lathe(
      at,
      [
        [0.034, 0],
        [0.042, 0.085],
        [0.036, 0.085],
        [0.032, 0.012],
        [0, 0.012],
      ],
      n(10, 7, 4),
      WOOL[(k * 3) % 5],
      MATTE + DRY,
    );
    if (level === "close")
      f.box(add(at, [-0.012, 0.022, -0.066]), add(at, [0.012, 0.062, -0.04]), WOOL[(k * 3) % 5], MATTE + DRY);
  }
  f.box([-0.6, top, -0.3], [0.05, top + 0.02, 0.02], LARCH, WOOD + DRY);
  for (let k = 0; k < n(18, 10, 3); k += 1)
    f.lathe(
      [-0.54 + 0.105 * (k % 6), top + 0.02, -0.24 + 0.1 * Math.floor(k / 6)],
      [
        [0.044, 0],
        [0.044, 0.014],
        [0.036, 0.02],
        [0, 0.02],
      ],
      n(6, 6, 5),
      (q) => (q === 2 ? tint(CREAM, 1.1) : [0.34, 0.15, 0.055]),
      MATTE + DRY,
    );
  [
    [-0.6, 1.3],
    [0.2, 1],
    [0.7, 1.25],
    [1.3, 1],
  ].forEach(([x, k]) => f.lantern([x, 1.22, 0.13], k));
  return f;
};
const wool = (level) => {
  const f = new Craft(level),
    roll = dice(523),
    n = (a, b, c) => pick(level, a, b, c),
    hue = () => WOOL[Math.floor(roll() * WOOL.length)];
  // front shelf, 0.66: skeins in rows; middle, 0.82: balls in baskets and folded blankets; back, 0.98: hats
  for (let k = 0; k < n(22, 22, 9); k += 1) {
    const x = -1.5 + (3 * k) / (n(22, 22, 9) - 1),
      c = WOOL[Math.floor(k / 3) % WOOL.length];
    for (const up of level === "far" ? [0] : [0, 1])
      f.lathe(
        [x + up * 0.03, 0.705 + 0.075 * up, -0.72],
        [
          [0.012, 0],
          [0.043, 0.035],
          [0.047, 0.1],
          [0.036, 0.15],
          [0.047, 0.2],
          [0.012, 0.24],
        ],
        n(9, 6, 4),
        (q, s) => tint(c, (q + s) % 2 ? 1.18 : 0.8),
        MATTE + DRY,
        { dir: [0, 0, 1] },
      );
  }
  for (const x of [-1.3, -0.72, 0.86]) {
    f.lathe(
      [x, 0.82, -0.23],
      [
        [0.15, 0],
        [0.19, 0.12],
        [0.18, 0.12],
        [0.15, 0.03],
        [0, 0.03],
      ],
      n(14, 9, 6),
      (q, k) => tint([0.42, 0.27, 0.12], (q + k) % 2 ? 1.1 : 0.8),
      WOOD + DRY,
    );
    for (let k = 0; k < n(9, 7, 4); k += 1) {
      const a = k * 2.4,
        r = 0.045 * Math.sqrt(k),
        c = hue();
      f.ball([x + Math.cos(a) * r, 0.92 + 0.05 * (1 - r * 6), -0.23 + Math.sin(a) * r], 0.058, (q, s) =>
        tint(c, (q + s) % 2 ? 1.15 : 0.85),
      );
    }
  }
  for (const [x, many] of [
    [-0.12, 5],
    [0.38, 4],
    [1.36, 5],
  ])
    for (let k = 0; k < many; k += 1) {
      const y = 0.82 + 0.058 * k,
        c = WOOL[(k * 3 + many + Math.round(x * 5) + 8) % WOOL.length],
        j = (roll() - 0.5) * 0.02;
      f.box([x - 0.2 + j, y, -0.4], [x + 0.2 + j, y + 0.054, -0.08], c, MATTE + DRY, "b");
      if (level !== "far")
        for (const q of [-0.13, 0.13])
          f.box(
            [x + q - 0.018 + j, y + 0.002, -0.403],
            [x + q + 0.018 + j, y + 0.0555, -0.078],
            WOOL[(k * 3 + 3) % WOOL.length],
            MATTE + DRY,
            "bew",
          );
    }
  for (let k = 0; k < 8; k += 1) {
    const x = -1.42 + 0.405 * k,
      c = WOOL[(k * 5) % 8],
      c2 = WOOL[(k * 5 + 3) % 8];
    f.lathe(
      [x, 0.98, 0.14],
      [
        [0.105, 0],
        [0.112, 0.055],
        [0.1, 0.06],
        [0.1, 0.1],
        [0.082, 0.16],
        [0.04, 0.205],
        [0, 0.215],
      ],
      n(14, 9, 5),
      (q, s) => (q < 2 ? tint(c2, s % 2 ? 1.12 : 0.88) : q === 3 ? CREAM : c),
      MATTE + DRY,
    );
    f.ball([x, 1.225, 0.14], 0.036, tint(c2, 1.1));
  }
  // a line with mittens, socks and scarves
  const y = 1.74,
    z = 0.3;
  f.beam([-1.6, y, z], [1.6, y, z], 0.008, 0.008, KRAFT, MATTE + DRY);
  for (let k = 0; k < 15; k += 1) {
    const x = -1.47 + 0.21 * k,
      c = WOOL[(k * 3 + 1) % 8],
      c2 = WOOL[(k * 3 + 4) % 8],
      sort = k % 5;
    if (sort === 2) {
      f.drape(
        [
          [z + 0.012, y - 0.42],
          [z + 0.014, y - 0.34],
          [z + 0.012, y],
          [z - 0.012, y],
          [z - 0.016, y - 0.46],
          [z - 0.014, y - 0.53],
        ],
        0.13,
        c,
        c2,
        [x, 0, 0],
      );
      continue;
    }
    if (sort === 4)
      f.lathe(
        [x, y - 0.24, z],
        [
          [0.02, -0.02],
          [0.044, 0.02],
          [0.042, 0.1],
          [0.04, 0.2],
          [0.043, 0.24],
        ],
        n(8, 6, 4),
        (q) => (q === 3 ? c2 : c),
        MATTE + DRY,
        { flat: 0.45 },
      );
    else
      f.lathe(
        [x, y - 0.2, z],
        [
          [0.012, 0],
          [0.046, 0.03],
          [0.05, 0.1],
          [0.036, 0.145],
          [0.042, 0.2],
        ],
        n(9, 6, 4),
        (q) => (q === 3 ? c2 : q === 1 && k % 2 ? CREAM : c),
        MATTE + DRY,
        { flat: 0.4 },
      );
    if (sort !== 4 && level !== "far")
      f.lathe(
        [x + 0.04, y - 0.15, z],
        [
          [0.004, 0.055],
          [0.017, 0.045],
          [0.018, 0.02],
          [0.006, 0],
        ],
        5,
        c,
        MATTE + DRY,
        { flat: 0.6, dir: [0.5, 1, 0] },
      );
  }
  return f;
};
/** Snow nobody has swept off a seat of this size: thick in the middle, round at the edges, a little uneven. */
const cushion = (f, [x0, x1], [z0, z1], y, thick, level) => {
  const nx = pick(level, 18, 8, 3),
    nz = pick(level, 6, 4, 3),
    round = (t) => Math.sqrt(Math.max(0, 1 - Math.abs(2 * t - 1) ** 5)),
    at = (i, k) => {
      const a = i / nx,
        b = k / nz,
        x = x0 + (x1 - x0) * a,
        z = z0 + (z1 - z0) * b;
      return [
        x,
        y +
          thick *
            (0.1 + 0.9 * round(a) * round(b)) *
            (1 + 0.1 * Math.sin(x * 9 + y * 5) + 0.07 * Math.sin(x * 23 + z * 11)),
        z,
      ];
    },
    white = [0.8, 0.85, 0.92],
    up = (i, k) => {
      const p = at(Math.max(0, i - 1), k),
        q = at(Math.min(nx, i + 1), k),
        r = at(i, Math.max(0, k - 1)),
        s = at(i, Math.min(nz, k + 1));
      return unit(cross([s[0] - r[0], s[1] - r[1], s[2] - r[2]], [q[0] - p[0], q[1] - p[1], q[2] - p[2]]));
    };
  for (let i = 0; i < nx; i += 1)
    for (let k = 0; k < nz; k += 1)
      f.face([at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)], white, MATTE, [
        up(i, k),
        up(i, k + 1),
        up(i + 1, k + 1),
        up(i + 1, k),
      ]);
  for (const [a, b] of [
    [
      [x0, z1],
      [x1, z1],
    ],
    [
      [x1, z0],
      [x0, z0],
    ],
    [
      [x0, z0],
      [x0, z1],
    ],
    [
      [x1, z1],
      [x1, z0],
    ],
  ]) {
    const dip = y + thick * 0.1;
    f.face(
      [
        [a[0], y - 0.004, a[1]],
        [b[0], y - 0.004, b[1]],
        [b[0], dip, b[1]],
        [a[0], dip, a[1]],
      ],
      white,
      MATTE,
    );
  }
};
/** Three wide timber chairs round a middle, their backs to the outside; the third number turns a chair by degrees. */
const SEATS = [
  [0, 1.2, 0],
  [1.12, -0.6, 120],
  [-1.12, -0.6, -120],
];
/** A blanket thrown over the back of a chair that leans outwards. */
const blanket = (f, [x, z, turn], colour, band, over = 0.4) =>
  f.drape(
    [
      [0.165, 1.02 - over],
      [0.2, 0.72],
      [0.29, 0.9],
      [0.335, 1.035],
      [0.4, 1.045],
      [0.425, 0.95],
      [0.43, 1.02 - over * 0.9],
    ],
    0.5,
    colour,
    band,
    [x, z, (turn * Math.PI) / 180],
  );
const fire = (level) => {
  const f = new Craft(level),
    roll = dice(97),
    sides = pick(level, 20, 12, 7),
    logs = pick(level, 7, 5, 3);
  f.lathe(
    [0, 0, 0],
    [
      [0.1, 0.14],
      [0.27, 0.2],
      [0.36, 0.31],
      [0.39, 0.42],
      [0.36, 0.42],
      [0.3, 0.32],
      [0, 0.29],
    ],
    sides,
    (n) => (n > 3 ? [0.06, 0.045, 0.04] : IRON),
    METAL + DRY,
  );
  if (level !== "far")
    for (let k = 0; k < 3; k += 1) {
      const a = (k * TAU) / 3 + 0.5;
      f.beam(
        [Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32],
        [Math.cos(a) * 0.17, 0.24, Math.sin(a) * 0.17],
        0.03,
        0.03,
        IRON,
        METAL + DRY,
      );
    }
  f.lathe(
    [0, 0.3, 0],
    [
      [0.24, 0],
      [0.12, 0.035],
      [0, 0.05],
    ],
    sides,
    (_, k) => [0.62, 0.1 + (0.11 * ((k * 7) % 3)) / 2, 0.015],
    GLOW + DRY,
  );
  for (let k = 0; k < logs; k += 1) {
    const a = k * 2.4,
      r = 0.2;
    f.beam(
      [Math.cos(a) * r, 0.34 + 0.02 * (k % 2), Math.sin(a) * r],
      [Math.cos(a + 2.7) * r * 0.55, 0.45 + 0.03 * roll(), Math.sin(a + 2.7) * r * 0.55],
      0.055,
      0.055,
      tint(BARK, 0.7 + 0.8 * roll()),
      WOOD + DRY,
    );
  }
  blanket(f, SEATS[0], WOOL[0], WOOL[3]);
  blanket(f, SEATS[1], WOOL[2], WOOL[1], 0.5);
  blanket(f, SEATS[2], WOOL[4], WOOL[3], 0.44);
  return f;
};
const rest = (level) => {
  const f = new Craft(level),
    n = pick(level, 10, 7, 4);
  blanket(f, SEATS[0], WOOL[1], WOOL[5]);
  blanket(f, SEATS[1], WOOL[3], WOOL[0], 0.48);
  blanket(f, SEATS[2], WOOL[2], WOOL[3], 0.42);
  f.lantern([0.02, 0.47, 0.03], 1.7);
  [
    [0.24, 0.12],
    [-0.2, 0.18],
    [-0.1, -0.24],
  ].forEach(([x, z], k) => {
    f.lathe(
      [x, 0.47, z],
      [
        [0.034, 0],
        [0.042, 0.085],
        [0.036, 0.085],
        [0.032, 0.03],
        [0, 0.03],
      ],
      n,
      WOOL[(k * 3) % 5],
      MATTE + DRY,
    );
  });
  return f;
};
const seatSnow = (level) => {
  const f = new Craft(level);
  cushion(f, [-0.88, 0.84], [-0.27, 0.27], 0.445, 0.1, level);
  return f;
};
/** A small fir in a clay pot, where the asters stood. */
const potFir = (level) => {
  const f = new Craft(level),
    roll = dice(41),
    many = pick(level, 210, 60, 16),
    tall = 0.72;
  f.lathe(
    [0, 0, 0],
    [
      [0.13, 0],
      [0.19, 0.24],
      [0.2, 0.27],
      [0.18, 0.27],
      [0, 0.24],
    ],
    pick(level, 14, 9, 6),
    [0.46, 0.2, 0.1],
    MATTE + DRY,
  );
  f.beam([0, 0.2, 0], [0, 0.3 + tall * 0.7, 0], 0.024, 0.024, BARK, WOOD + DRY);
  for (let k = 0; k < many; k += 1) {
    const t = k / many,
      a = k * 2.4,
      w = 0.29 * (1 - t) ** 0.85 + 0.03;
    f.sprig(
      roll,
      [0, 0.3 + tall * t * 0.95, 0],
      [Math.cos(a), 0.12 + 1.6 * t * t, Math.sin(a)],
      w * (0.8 + 0.3 * roll()),
      w * pick(level, 0.3, 0.42, 0.6) + 0.012,
      FIR[k % 4],
    );
  }
  for (let k = 0; k < pick(level, 9, 5, 0); k += 1) {
    const t = 0.12 + k / 11,
      a = k * 2.4 + 0.7,
      w = 0.27 * (1 - t);
    f.ball([Math.cos(a) * w, 0.31 + tall * t, Math.sin(a) * w], 0.02, k % 2 ? RED : [0.66, 0.42, 0.1]);
  }
  return f;
};
export const goods = { greens, hot, wool, fire, rest, seatSnow, potFir };
