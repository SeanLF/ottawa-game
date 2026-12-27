import type { Tools } from "./joinery.ts";
import type { Point } from "./plan.ts";
import type { Spot, Tint } from "./shell.ts";

const GREY = (v: number): Tint => [v, v, v],
  SCREEN: Tint = [0.02, 0.02, 0.025],
  LIT: Tint = [0.24, 0.4, 0.5],
  SHADE: Tint = [1.15, 0.98, 0.72],
  PAPER: Tint = [0.72, 0.7, 0.64],
  BLACK: Tint = [0.012, 0.012, 0.014],
  IVORY: Tint = [0.85, 0.83, 0.77],
  CHINA: Tint = [0.78, 0.8, 0.82],
  IRON: Tint = [0.03, 0.028, 0.026],
  LEAF: Tint = [0.05, 0.16, 0.05];
const BAGS: Tint[] = [
    [0.17, 0.07, 0.03],
    [0.03, 0.055, 0.13],
    [0.05, 0.1, 0.07],
    [0.3, 0.22, 0.13],
    [0.28, 0.04, 0.035],
    [0.05, 0.05, 0.055],
  ],
  BOOKS: Tint[] = [
    [0.22, 0.035, 0.03],
    [0.035, 0.07, 0.15],
    [0.06, 0.12, 0.06],
    [0.3, 0.2, 0.08],
    [0.1, 0.055, 0.03],
    [0.32, 0.28, 0.2],
  ],
  PETALS: Tint[] = [
    [0.85, 0.82, 0.76],
    [0.8, 0.3, 0.32],
    [0.86, 0.6, 0.2],
    [0.8, 0.5, 0.56],
    [0.86, 0.82, 0.74],
  ];
/** One of a row, by where a thing stands, so that two side by side differ. */
const pick = <T>(all: readonly T[], [x, y]: Point, more = 0): T =>
  all[Math.abs(Math.round(x * 7 + y * 13) + more) % all.length];
const tone = (t: Tint, k: number): Tint => [t[0] * k, t[1] * k, t[2] * k];
type Range = [number, number];
const about = (mid: number, half: number): Range => [mid - half, mid + half];

/** A lamp for a table: a foot of brass and a shade with light in it. */
const lamp = ({ kit }: Tools, at: Point, z: number, size = 1): void => {
  kit.metal.turned(
    at,
    z,
    [
      [0.09, 0],
      [0.09, 0.02],
      [0.03, 0.05],
      [0.045, 0.14],
      [0.02, 0.26],
      [0.016, 0.36],
    ].map(([r, h]) => [r * size, h * size] as const),
    GREY(1),
    10,
  );
  kit.glow.turned(
    at,
    z + 0.3 * size,
    [
      [0.19, 0],
      [0.115, 0.24],
    ].map(([r, h]) => [r * size, h * size] as const),
    SHADE,
    16,
  );
};
/** A suitcase with two straps and a handle, its broad side to the front. */
const bag = (
  { put }: Tools,
  left: number,
  ahead: number,
  up: number,
  [wide, high, deep]: readonly [number, number, number],
  tint: Tint,
): void => {
  put("paint", about(ahead, deep / 2), about(left, wide / 2), [up, up + high], tint);
  for (const e of [-1, 1])
    put(
      "paint",
      about(ahead, deep / 2 + 0.008),
      about(left + e * wide * 0.27, 0.018),
      [up, up + high + 0.006],
      tone(tint, 0.45),
    );
  put("metal", about(ahead, 0.014), about(left, 0.09), [up + high + 0.03, up + high + 0.048], GREY(0.8));
  for (const e of [-1, 1])
    put("metal", about(ahead, 0.012), about(left + e * 0.085, 0.01), [up + high, up + high + 0.045], GREY(0.8));
};
/** A seat with rolled arms and a cushion for everybody on it. */
const padded = ({ put, half }: Tools, stuff: "cloth" | "ruby"): void => {
  const seats = Math.max(1, Math.round((half * 2 - 0.44) / 0.6)),
    each = (half * 2 - 0.44) / seats,
    leg = half - 0.14;
  put(stuff, [-0.4, 0.38], [-half + 0.1, half - 0.1], [0.12, 0.3], GREY(0.72));
  put(stuff, [-0.46, -0.24], [-half + 0.08, half - 0.08], [0.12, 0.84], GREY(0.86));
  put(stuff, [-0.48, -0.2], [-half + 0.05, half - 0.05], [0.8, 0.88], GREY(0.95));
  for (let j = 0; j < seats; j += 1) {
    const mid = (j - (seats - 1) / 2) * each;
    put(stuff, [-0.24, 0.42], about(mid, each / 2 - 0.012), [0.3, 0.46], GREY(1.02));
    put(stuff, [-0.26, -0.14], about(mid, each / 2 - 0.03), [0.46, 0.78], GREY(1.06));
  }
  for (const e of [-1, 1]) {
    put(stuff, [-0.44, 0.38], about(e * (half - 0.12), 0.1), [0.12, 0.56], GREY(0.84));
    put(stuff, [-0.45, 0.42], about(e * (half - 0.11), 0.13), [0.56, 0.66], GREY(0.98));
    for (const q of [-0.36, 0.32]) put("wood", about(q, 0.035), about(e * leg, 0.035), [0, 0.12], GREY(0.4));
  }
};
/** What stands in the lobby of a hotel, made so that the next one needs only data. */
export const HOTEL: Record<string, (k: Tools) => void> = {
  /** The desk where guests arrive: panels of oak under a top of marble, screens and a lower table on the side of the staff, a bell, a lamp at each end. */
  reception: (k) => {
    const { kit, put, half, t, z, spot } = k,
      n = Math.max(2, Math.round(t.wide / 0.95)),
      each = t.wide / n;
    put("wood", [0.2, 0.42], [-half, half], [0.12, 1.08], GREY(0.95));
    put("stone", [0.18, 0.46], [-half, half], [0, 0.12], GREY(0.45));
    put("stone", [0.04, 0.54], [-half - 0.06, half + 0.06], [1.08, 1.14], GREY(1.1));
    put("wood", [-0.42, 0.2], [-half, half], [0.72, 0.77], GREY(0.8));
    for (const e of [-1, 1]) put("wood", [-0.42, 0.42], about(e * (half - 0.03), 0.03), [0, 1.08], GREY(0.75));
    for (let j = 0; j < n; j += 1) {
      const mid = -half + each * (j + 0.5);
      put("wood", [0.42, 0.45], about(mid, each * 0.4), [0.2, 1], GREY(0.68));
      put("wood", [0.44, 0.47], about(mid, each * 0.31), [0.31, 0.89], GREY(1.12));
    }
    for (let j = 0; j <= n; j += 1) put("wood", [0.42, 0.49], about(-half + each * j, 0.045), [0.12, 1.08], GREY(0.85));
    put("metal", [0.49, 0.505], [-half, half], [1.02, 1.05], GREY(1.2));
    const seats = Math.max(1, Math.round(t.wide / 2.3));
    for (let j = 0; j < seats; j += 1) {
      const mid = -half + (t.wide * (j + 0.5)) / seats;
      put("paint", [-0.05, -0.02], about(mid, 0.28), [0.94, 1.27], SCREEN);
      put("glow", [-0.056, -0.05], about(mid, 0.26), [0.96, 1.25], LIT);
      put("paint", about(-0.03, 0.07), about(mid, 0.1), [0.77, 0.78], SCREEN);
      put("paint", about(-0.03, 0.02), about(mid, 0.03), [0.78, 0.96], SCREEN);
    }
    for (const e of [-1, 1]) lamp(k, spot(e * (half - 0.3), 0.28), z + 1.14, 1.05);
    kit.metal.turned(
      spot(half * 0.24, 0.36),
      z + 1.14,
      [
        [0.075, 0],
        [0.075, 0.015],
        [0.06, 0.04],
        [0.025, 0.066],
        [0.009, 0.07],
        [0.009, 0.085],
        [0.001, 0.09],
      ],
      GREY(1.4),
      14,
    );
  },
  /** A rack of pigeonholes on the wall behind the desk, with a key or a letter in most of them. */
  keys: ({ put, half, t }) => {
    const high = t.size[1] ?? 1.7,
      across = Math.round(t.wide / 0.27),
      rows = Math.round(high / 0.24),
      w = t.wide / across,
      h = high / rows;
    put("wood", [0, 0.02], [-half, half], [0, high], GREY(0.32));
    for (let j = 0; j <= rows; j += 1)
      put("wood", [0, 0.17], [-half, half], about(h * j, 0.012), GREY(j % rows ? 0.95 : 0.7));
    for (let i = 0; i <= across; i += 1)
      put("wood", [0, 0.165], about(-half + w * i, 0.012), [0, high], GREY(i % across ? 0.9 : 0.7));
    for (let j = 0; j < rows; j += 1)
      for (let i = 0; i < across; i += 1) {
        const mid = -half + w * (i + 0.5),
          up = h * j;
        if ((i * 5 + j * 7) % 4 < 2) put("metal", [0.09, 0.1], about(mid, 0.022), [up + 0.05, up + 0.15], GREY(1.3));
        else if ((i * 3 + j) % 4) put("paint", [0.05, 0.12], about(mid, 0.05), [up + 0.012, up + 0.14], PAPER);
      }
    for (const [a, b] of [
      [-0.14, -0.012],
      [high + 0.012, high + 0.1],
    ] as Range[])
      put("wood", [0, 0.2], [-half - 0.05, half + 0.05], [a, b], GREY(0.7));
  },
  /** The round case of a door that turns, of wood and glass. Its wings are drawn in revolving.ts. */
  revolving: ({ kit, t, z, half: r }) => {
    const [x, y] = t.at,
      high = 2.35,
      at = (a: number): Point => [x + r * Math.cos(a), y + r * Math.sin(a)];
    kit.wood.turned(
      t.at,
      z + high,
      [
        [r - 0.08, 0],
        [r + 0.05, 0],
        [r + 0.05, 0.42],
        [r + 0.1, 0.46],
        [r + 0.1, 0.54],
        [0.001, 0.54],
      ],
      GREY(0.8),
      28,
    );
    kit.wood.turned(
      t.at,
      z + high,
      [
        [r - 0.08, 0],
        [0.001, 0],
      ],
      GREY(0.5),
      28,
    );
    kit.metal.turned(
      t.at,
      z,
      [
        [0.045, 0],
        [0.045, high],
      ],
      GREY(1.1),
      8,
    );
    for (const way of [0, Math.PI])
      for (const e of [-1, 1]) {
        const a = t.turn + way + e * 0.69,
          [px, py] = at(a),
          out = t.turn + (e * Math.PI) / 2 + way,
          wide = r - r * Math.sin(0.69),
          far: Point = [px + wide * Math.cos(out), py + wide * Math.sin(out)];
        kit.wood.box([px, py, ...far], z, z + high + 0.42, 0.06, GREY(0.8));
      }
    for (const side of [Math.PI / 2, -Math.PI / 2])
      for (let k = 0; k <= 5; k += 1) {
        const a = t.turn + side + (k / 5 - 0.5) * 1.75;
        kit.wood.block(at(a), a, [-0.035, 0.035], [-0.035, 0.035], [z, z + high], GREY(0.85));
        if (k < 5) {
          const b = a + 0.35;
          for (const [low, top] of [
            [0, 0.42],
            [high - 0.1, high],
          ] as Range[])
            kit.wood.box([...at(a), ...at(b)], z + low, z + top, 0.05, GREY(0.75));
        }
      }
  },
  /** A fireplace on a wall: a stone front with a shelf, and logs that burn in it. */
  hearth: ({ kit, put, half, spot, z }) => {
    const gap = half * 0.5,
      high = 0.82,
      shelf = 1.36;
    for (const e of [-1, 1]) {
      put("stone", [-0.3, 0.12], about((e * (gap + half)) / 2, (half - gap) / 2), [0, shelf - 0.12], GREY(0.92));
      put(
        "stone",
        [0.12, 0.17],
        about((e * (gap + half)) / 2, (half - gap) / 2 - 0.09),
        [0.1, shelf - 0.24],
        GREY(1.04),
      );
    }
    put("stone", [-0.3, 0.14], [-gap, gap], [high, shelf - 0.12], GREY(0.96));
    put("stone", [-0.3, 0.26], [-half - 0.08, half + 0.08], [shelf - 0.12, shelf], GREY(1.08));
    put("stone", [0.1, 0.55], [-half * 0.8, half * 0.8], [0, 0.045], GREY(0.4));
    put("paint", [-0.3, -0.28], [-gap, gap], [0, high], IRON);
    for (const [ahead, up, long, tint] of [
      [-0.12, 0.13, 0.8, 0.9],
      [0.02, 0.12, 0.74, 1.1],
      [-0.05, 0.25, 0.66, 1],
    ] as const)
      kit.wood.beam(
        [...spot(-gap * long, ahead), z + up],
        [...spot(gap * long, ahead + 0.03), z + up + 0.02],
        0.13,
        GREY(tint * 0.6),
      );
    for (let j = 0; j < 7; j += 1) {
      const tall = 0.2 + (0.13 * ((j * 5) % 4)) / 3,
        side = (gap * (j - 3)) / 4.4;
      kit.glow.turned(
        spot(side, -0.06 + 0.05 * (j % 2)),
        z + 0.2,
        [
          [0.035, 0],
          [0.06, tall * 0.3],
          [0.03, tall * 0.7],
          [0.001, tall],
        ],
        j % 2 ? [1.5, 0.62, 0.14] : [1.35, 0.4, 0.07],
        6,
      );
    }
    put("glow", [-0.2, 0.06], [-gap * 0.7, gap * 0.7], [0.045, 0.07], [0.9, 0.22, 0.04]);
  },
  /** A cart of brass for the luggage, with three cases on it. */
  cart: (k) => {
    const { kit, put, spot, t, z } = k,
      l = 0.5,
      a = 0.27,
      bend = (e: number, f: number, v: number): Spot => {
        const q = (v * Math.PI) / 2,
          [x, y] = spot(e * l * Math.cos(q), f * a * Math.cos(q));
        return [x, y, z + 1.45 + 0.42 * Math.sin(q)];
      };
    put("metal", [-0.33, 0.33], [-0.58, 0.58], [0.16, 0.2], GREY(1.1));
    put("paint", [-0.31, 0.31], [-0.56, 0.56], [0.2, 0.225], [0.3, 0.02, 0.025]);
    for (const e of [-1, 1])
      for (const f of [-1, 1]) {
        put("paint", about(f * 0.24, 0.02), about(e * 0.46, 0.07), [0, 0.15], SCREEN);
        kit.metal.turned(
          spot(e * l, f * a),
          z,
          [
            [0.03, 0.2],
            [0.017, 0.24],
            [0.017, 1.46],
          ],
          GREY(1.25),
          8,
        );
        for (let q = 0; q < 5; q += 1) kit.metal.beam(bend(e, f, q / 5), bend(e, f, (q + 1) / 5), 0.032, GREY(1.25));
      }
    kit.metal.turned(
      t.at,
      z + 1.85,
      [
        [0.03, 0],
        [0.05, 0.04],
        [0.03, 0.09],
        [0.001, 0.1],
      ],
      GREY(1.3),
      10,
    );
    bag(k, -0.18, -0.05, 0.225, [0.62, 0.44, 0.22], pick(BAGS, t.at));
    bag(k, 0.36, 0, 0.225, [0.26, 0.56, 0.4], pick(BAGS, t.at, 2));
    bag(k, -0.2, -0.05, 0.72, [0.46, 0.3, 0.2], pick(BAGS, t.at, 3));
  },
  /** A suitcase on wheels with its handle pulled out. */
  suitcase: (k) => {
    const { put, t } = k,
      tint = pick(BAGS, t.at);
    bag(k, 0, 0, 0.05, [0.42, 0.6, 0.25], tint);
    for (const e of [-1, 1]) {
      put("paint", about(-0.08, 0.03), about(e * 0.16, 0.015), [0, 0.06], SCREEN);
      put("metal", about(-0.11, 0.008), about(e * 0.09, 0.008), [0.6, 1], GREY(0.7));
    }
    put("paint", about(-0.11, 0.015), about(0, 0.1), [0.99, 1.02], SCREEN);
  },
  sofa: (k) => {
    padded(k, "cloth");
  },
  /** A deep chair of the same make, in the red of the hall. */
  club: (k) => {
    padded(k, "ruby");
  },
  /** The door of an elevator in a frame of stone: two leaves of brass, and a half round dial over them. */
  cars: ({ kit, put, line, half, t, z }) => {
    const high = t.size[1] ?? 2.25,
      face = line(0.1, half),
      arc = (r: number): Point[] =>
        Array.from({ length: 15 }, (_, j): Point => {
          const a = (Math.PI * j) / 14;
          return [half + r * Math.cos(a), high + 0.3 + r * Math.sin(a)];
        });
    for (const e of [-1, 1]) {
      put("stone", [0, 0.12], e > 0 ? [half, half + 0.24] : [-half - 0.24, -half], [0, high + 0.2], GREY(0.72));
      put("metal", [0.02, 0.05], e > 0 ? [0.006, half] : [-half, -0.006], [0.02, high], GREY(0.95));
      for (const q of [0.2, 0.5, 0.8])
        put("metal", [0.05, 0.065], about(e * half * q, 0.02), [0.12, high - 0.12], GREY(1.35));
      for (const up of [0.12, high * 0.5, high - 0.12])
        put(
          "metal",
          [0.05, 0.07],
          e > 0 ? [half * 0.1, half * 0.9] : [-half * 0.9, -half * 0.1],
          about(up, 0.02),
          GREY(1.35),
        );
    }
    put("stone", [0, 0.14], [-half - 0.3, half + 0.3], [high, high + 0.24], GREY(0.78));
    kit.metal.face(face, z, arc(half * 0.62), [], GREY(1.15), 0.03);
    kit.paint.face(face, z, arc(half * 0.52), [], IVORY, 0.04);
    kit.paint.face(
      face,
      z,
      [
        [half - 0.02, high + 0.3],
        [half + 0.02, high + 0.3],
        [half - half * 0.32, high + 0.3 + half * 0.32],
      ],
      [],
      IRON,
      0.05,
    );
  },
  /** An opening high in a wall with a railing of iron, and a warm lit gallery behind it. `up` is its floor. */
  loge: ({ kit, put, line, half, t, z }) => {
    const high = t.size[1] ?? 2.3,
      wall = line(0.012, half);
    for (const [q, tint] of [
      [1, [0.33, 0.26, 0.18]],
      [0.86, [0.62, 0.5, 0.35]],
      [0.66, [0.84, 0.7, 0.5]],
    ] as [number, Tint][])
      kit.trim.face(
        wall,
        z,
        [
          [half - half * q, 0],
          [half + half * q, 0],
          [half + half * q, high * (0.4 + 0.6 * q)],
          [half - half * q, high * (0.4 + 0.6 * q)],
        ],
        [],
        tint,
        (1 - q) * 0.02,
      );
    for (const e of [-0.4, 0.4])
      kit.glow.turned(
        [wall[0] + (wall[2] - wall[0]) * (0.5 + e / 2), wall[1] + (wall[3] - wall[1]) * (0.5 + e / 2)],
        z + high * 0.62,
        [
          [0.04, 0],
          [0.09, 0.12],
          [0.05, 0.2],
        ],
        SHADE,
        8,
      );
    for (const e of [-1, 1]) put("trim", [0, 0.1], about(e * (half + 0.07), 0.07), [0, high], GREY(1.05));
    put("trim", [0, 0.12], [-half - 0.16, half + 0.16], [high, high + 0.16], GREY(1.05));
    put("trim", [0, 0.24], [-half - 0.16, half + 0.16], [-0.12, 0.02], GREY(1));
    for (const up of [0.08, 0.96]) put("paint", about(0.17, 0.02), [-half, half], about(up, 0.016), IRON);
    const n = Math.round(t.wide / 0.14);
    for (let j = 0; j <= n; j += 1)
      put("paint", about(0.17, 0.008), about(-half + (t.wide * j) / n, 0.008), [0.02, 0.96], IRON);
    for (let j = 1; j < n; j += 4)
      kit.paint.face(
        line(0.19, half),
        z,
        Array.from(
          { length: 10 },
          (_, q): Point => [
            (t.wide * (j + 0.5)) / n + 0.09 * Math.cos((q * Math.PI) / 5),
            0.52 + 0.16 * Math.sin((q * Math.PI) / 5),
          ],
        ),
        [
          Array.from(
            { length: 10 },
            (_, q): Point => [
              (t.wide * (j + 0.5)) / n + 0.065 * Math.cos((q * Math.PI) / 5),
              0.52 + 0.135 * Math.sin((q * Math.PI) / 5),
            ],
          ),
        ],
        IRON,
      );
  },
  /** A bookcase against a wall, full from end to end. */
  books: ({ put, half, t }) => {
    const high = t.size[1] ?? 2.5,
      rows = Math.round((high - 0.3) / 0.36),
      h = (high - 0.24) / rows;
    put("wood", [-0.18, -0.15], [-half, half], [0, high], GREY(0.4));
    for (const e of [-1, 0, 1]) put("wood", [-0.18, 0.18], about(e * (half - 0.025), 0.025), [0, high], GREY(0.85));
    for (let j = 0; j <= rows; j += 1)
      put("wood", [-0.18, 0.17], [-half, half], [0.12 + h * j - 0.025, 0.12 + h * j], GREY(0.9));
    put("wood", [-0.18, 0.18], [-half, half], [0, 0.12], GREY(0.7));
    put("wood", [-0.2, 0.24], [-half - 0.05, half + 0.05], [high, high + 0.09], GREY(0.8));
    for (let j = 0; j < rows; j += 1)
      for (let s = -half + 0.08, n = j * 5; s < half - 0.1; n += 1) {
        const wide = 0.045 + ((n * 7) % 5) * 0.022,
          tall = h * (0.62 + ((n * 3 + j) % 4) * 0.07);
        if (Math.abs(s + wide / 2) > 0.04 && n % 11 !== 7)
          put(
            "paint",
            [-0.1, 0.1],
            [s, s + wide - 0.006],
            [0.12 + h * j, 0.12 + h * j + tall],
            BOOKS[(n * 5 + j * 2) % BOOKS.length],
          );
        s += wide;
      }
  },
  /** A small round table with a lamp on it. */
  lamp_table: (k) => {
    const { kit, t, z } = k;
    kit.wood.turned(
      t.at,
      z,
      [
        [0.2, 0],
        [0.2, 0.04],
        [0.045, 0.1],
        [0.045, 0.52],
        [t.wide / 2, 0.55],
        [t.wide / 2, 0.6],
        [0.001, 0.6],
      ],
      GREY(0.75),
      20,
    );
    lamp(k, t.at, z + 0.6, 1.25);
  },
  /** An open newspaper in the hands of who sits there: it stands on the same place and looks the same way. */
  paper: ({ kit, spot, z }) => {
    for (const e of [-1, 1]) {
      const p = (left: number, ahead: number, up: number): Spot => {
        const [x, y] = spot(left, ahead);
        return [x, y, z + up];
      };
      kit.paint.quad(
        [p(0, 0.4, 0.68), p(e * 0.29, 0.34, 0.68), p(e * 0.29, 0.48, 1.03), p(0, 0.54, 1.03)],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        PAPER,
      );
      for (let j = 0; j < 6; j += 1) {
        const v = 0.12 + j * 0.13,
          w = v + 0.075,
          mix = (a: number, b: number, s: number): number => a + (b - a) * s,
          row = (s: number, u: number, off: number): Spot =>
            p(e * u * 0.29, mix(mix(0.4, 0.54, s), mix(0.34, 0.48, s), u) + off, mix(0.68, 1.03, s));
        for (const off of [-0.004, 0.004])
          kit.paint.quad(
            [row(v, 0.12, off), row(v, 0.9, off), row(w, 0.9, off), row(w, 0.12, off)],
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
            ],
            tone(PAPER, 0.45),
          );
      }
    }
  },
  /** A tall vase with a round bunch of flowers. */
  bouquet: ({ kit, t, z }) => {
    const r = t.wide / 2,
      [x, y] = t.at;
    kit.paint.turned(
      t.at,
      z,
      [
        [r * 0.3, 0],
        [r * 0.24, 0.05],
        [r * 0.42, r * 0.5],
        [r * 0.38, r * 0.8],
        [r * 0.24, r],
        [r * 0.3, r * 1.06],
      ],
      CHINA,
      16,
    );
    for (let k = 0; k < 15; k += 1) {
      const a = k * 2.4,
        c = Math.cos(a),
        s = Math.sin(a),
        far = r * (0.7 + (k % 3) * 0.2),
        up = z + r * (1.15 + (k % 4) * 0.22);
      kit.paint.quad(
        [
          [x, y, z + r],
          [x + c * far * 0.5 - s * 0.05, y + s * far * 0.5 + c * 0.05, up],
          [x + c * far, y + s * far, up + r * 0.12],
          [x + c * far * 0.5 + s * 0.05, y + s * far * 0.5 - c * 0.05, up],
        ],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        tone(LEAF, 0.8 + (k % 3) * 0.3),
      );
    }
    const heads = r < 0.3 ? 14 : 30;
    for (let k = 0; k < heads; k += 1) {
      const a = k * 2.4,
        v = (k + 0.5) / heads,
        lift = (Math.PI / 2) * (1 - v ** 0.6),
        far = r * 0.92 * Math.cos(lift * 0.95),
        size = r * (heads < 30 ? 0.18 : 0.13 + (k % 3) * 0.025);
      kit.paint.turned(
        [x + far * Math.cos(a), y + far * Math.sin(a)],
        z + r * 1.45 + r * 0.78 * Math.sin(lift),
        [
          [0.001, 0],
          [size, size * 0.5],
          [size * 0.85, size * 1.1],
          [0.001, size * 1.25],
        ],
        pick(PETALS, t.at, k * 3 + (k >> 2)),
        7,
      );
    }
  },
  /** A grand piano with its lid up. Who plays sits before the keys. */
  piano: ({ kit, put, spot, z }) => {
    const curve: Point[] = [
        [-0.74, 0.5],
        [-0.74, -0.95],
        [-0.6, -1.12],
        [-0.32, -1.15],
        [-0.08, -1.02],
        [0.1, -0.7],
        [0.3, -0.35],
        [0.58, -0.12],
        [0.74, 0.12],
        [0.74, 0.5],
      ],
      ring = curve.map(([l, a]) => spot(l, a)),
      raised = (l: number, a: number): Spot => {
        const [x, y] = spot(-0.74 + (l + 0.74) * 0.74, a);
        return [x, y, z + 0.99 + (l + 0.74) * 0.67];
      };
    kit.paint.sheet(
      [0.64, 0.98].map((up) => ring.map(([x, y]): Spot => [x, y, z + up])),
      tone(BLACK, 1.4),
      undefined,
      true,
    );
    kit.metal.plate({ outer: ring, holes: [] }, z + 0.9, true, GREY(0.8));
    kit.paint.plate({ outer: ring, holes: [] }, z + 0.64, false, BLACK);
    kit.paint.sheet(
      [curve.map(([l, a]) => raised(l * 0.01 - 0.73, a)), curve.map(([l, a]) => raised(l, a))],
      tone(BLACK, 2.2),
    );
    const [px, py] = spot(0.62, -0.05),
      top = raised(0.62, -0.05);
    kit.paint.beam([px, py, z + 0.95], top, 0.025, BLACK);
    put("paint", [0.46, 0.76], [-0.76, 0.76], [0.6, 0.7], BLACK);
    for (const e of [-1, 1]) {
      put("paint", [0.46, 0.78], about(e * 0.735, 0.03), [0.6, 0.84], BLACK);
      put("paint", about(0.36, 0.045), about(e * 0.62, 0.045), [0, 0.62], BLACK);
    }
    put("paint", about(-0.85, 0.045), about(-0.35, 0.045), [0, 0.64], BLACK);
    put("paint", [0.52, 0.72], [-0.7, 0.7], [0.7, 0.72], IVORY);
    for (let j = 0; j < 36; j += 1)
      if (![2, 6].includes(j % 7)) put("paint", [0.52, 0.64], about(-0.67 + j * 0.0385, 0.009), [0.72, 0.735], BLACK);
    put("paint", [0.42, 0.45], [-0.36, 0.36], [0.98, 1.2], tone(BLACK, 1.6));
    put("paint", about(1.12, 0.17), about(0, 0.36), [0.36, 0.46], [0.05, 0.015, 0.012]);
    for (const e of [-1, 1]) put("paint", about(1.12, 0.14), about(e * 0.3, 0.025), [0, 0.36], BLACK);
  },
};
