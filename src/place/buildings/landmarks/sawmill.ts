import { frameOf, pen, sidesOf } from "./classical-parts.ts";
import { panel, spot, storey } from "./gothic.ts";
import type { sheet } from "./mesh-sheet.ts";

type Point = number[];
type Sheet = ReturnType<typeof sheet>;
type Pen = ReturnType<typeof pen>;
type Side = ReturnType<typeof sidesOf>[number];
type Spot = Parameters<typeof panel>[2][number];
interface Draw extends Pen {
  s: Sheet;
}
interface Mill {
  file: string;
  at: [number, number];
  turn: number;
  z: number;
  long: number;
  wide: number;
  tone: number[];
  slide?: { side: number; run: number; down: number };
  yard: number;
  turret?: boolean;
  deck?: number;
  burner?: boolean;
}
interface Plan {
  boiler: [number, number, number, number];
  stack: [number, number];
  burner: [number, number] | null;
}

const GREY = [0.36, 0.335, 0.29],
  PALE = [0.5, 0.47, 0.39],
  WORN = [0.255, 0.215, 0.165],
  RED = [0.24, 0.085, 0.055],
  TRIM = [0.56, 0.53, 0.45],
  SHINGLE = [0.17, 0.15, 0.125],
  DARK = [0.028, 0.026, 0.024],
  TIMBER = [0.2, 0.155, 0.105],
  FRESH = [0.5, 0.375, 0.215],
  BRICK = [0.28, 0.115, 0.07],
  RUST = [0.105, 0.065, 0.045];
const MILLS: Mill[] = [
  {
    file: "sawmill-channel",
    at: [-1693, -135],
    turn: 30,
    z: 54.1,
    long: 40,
    wide: 18,
    tone: PALE,
    slide: { side: -1, run: 7, down: -1.5 },
    yard: 1,
    turret: true,
    deck: 10,
  },
  {
    file: "sawmill-cove",
    at: [-1477, -81],
    turn: 45,
    z: 52.2,
    long: 40,
    wide: 18,
    tone: WORN,
    slide: { side: 1, run: 27, down: -10.6 },
    yard: -1,
  },
  { file: "sawmill-bridge", at: [-1759, 333], turn: 0, z: 51.3, long: 40, wide: 18, tone: RED, yard: 1, burner: true },
  {
    file: "sawmill-bay",
    at: [-1915, 345],
    turn: 75,
    z: 51.4,
    long: 40,
    wide: 18,
    tone: WORN,
    slide: { side: 1, run: 18, down: 1 },
    yard: -1,
    burner: true,
  },
  {
    file: "sawmill-race",
    at: [-1429, -291],
    turn: 120,
    z: 54.6,
    long: 62,
    wide: 22,
    tone: PALE,
    yard: -1,
    turret: true,
  },
  {
    file: "sawmill-flats",
    at: [-1609, -345],
    turn: 105,
    z: 56.7,
    long: 62,
    wide: 22,
    tone: WORN,
    yard: 1,
    burner: true,
  },
];
const FLOOR = 1.5,
  HIGH = 27,
  box = (u0: number, u1: number, v0: number, v1: number): Point[] => [
    [u0, v0],
    [u1, v0],
    [u1, v1],
    [u0, v1],
  ];
const plan = ({ long, wide, yard, burner }: Pick<Mill, "long" | "wide" | "yard" | "burner">): Plan => {
  const v = wide / 2,
    boiler: [number, number, number, number] =
      yard > 0 ? [long / 2 - 11, long / 2 - 2, v, v + 7] : [long / 2 - 11, long / 2 - 2, -v - 7, -v];
  return {
    boiler,
    stack: [long / 2 + 0.6, yard * (v + 3.4)],
    burner: burner ? [-long / 2 + 5, yard * (v + 9)] : null,
  };
};
const upright = ([u, z]: Spot): Point => [z, u, 1, 1];
const gable = (
  d: Draw,
  w: Side,
  { wide, tone }: Pick<Mill, "wide" | "tone">,
  eaves: number,
  knee: number,
  ridge: number,
  doors: number[],
  detail: boolean,
): void => {
  const m = wide / 2,
    k = wide / 18,
    ring: Spot[] = [
      [0, FLOOR],
      [w.long, FLOOR],
      [w.long, eaves],
      [m + m / 2, knee],
      [m, ridge],
      [m / 2, knee],
      [0, eaves],
    ];
  panel(d, w, ring, [], 0, "boards", tone, upright);
  const diamond = (u: number, z: number, r: number): void => {
    const rings: [number, number, string, number[]][] = [
      [r + 0.16, 0.05, "plaster", TRIM],
      [r, 0.08, "flat", DARK],
    ];
    for (const [q, e, look, c] of rings)
      if (detail || look === "flat")
        panel(
          d,
          w,
          [
            [m + u - q, z],
            [m + u, z - q],
            [m + u + q, z],
            [m + u, z + q],
          ],
          [],
          e,
          look,
          c,
        );
  };
  for (const [u, z, r] of [
    [0, 10.4, 0.95],
    [-2.7, 8.6, 0.85],
    [2.7, 8.6, 0.85],
    [-5.7, 6.4, 0.75],
    [5.7, 6.4, 0.75],
  ])
    diamond(u * k, z * k, r * k);
  if (detail) for (const u of [-7.6, -5.4, 0, 5.4, 7.6]) diamond(u * k, 3.7, 0.45);
  d.plate(w, m - 1.9 * k, m + 1.9 * k, 6.4 * k, 7.5 * k, 0.07, "pane:1", TRIM, true);
  for (const u of doors) {
    d.plate(w, m + u - 1.25, m + u + 1.25, FLOOR + 0.05, FLOOR + 2.9, 0.06, "flat", DARK);
    if (detail) {
      d.block(w, m + u - 1.45, m + u + 1.45, FLOOR + 2.9, FLOOR + 3.15, 0, 0.14, "plaster", TRIM);
      for (const e of [-1.35, 1.35])
        d.block(w, m + u + e - 0.1, m + u + e + 0.1, FLOOR, FLOOR + 2.9, 0, 0.12, "plaster", TRIM);
    }
  }
  if (detail)
    for (const [a, b] of [
      [
        [0, eaves],
        [m / 2, knee],
      ],
      [
        [m / 2, knee],
        [m, ridge],
      ],
      [
        [m, ridge],
        [m * 1.5, knee],
      ],
      [
        [m * 1.5, knee],
        [w.long, eaves],
      ],
    ])
      d.s.bar(
        d.place(spot(w, a[0], a[1], 0.3)),
        d.place(spot(w, b[0], b[1], 0.3)),
        0.12,
        "plaster",
        [0, 0, 1],
        0.34,
        TRIM,
      );
};
const slides = (d: Draw, w: Side, { run, down }: NonNullable<Mill["slide"]>, detail: boolean): void => {
  const { s, place } = d,
    m = w.long / 2,
    far = run + 5,
    foot = down - 0.4,
    top = FLOOR + 0.15,
    z = (e: number): number => top + (foot - top) * (e / far),
    at = (u: number, e: number, up: number): Point => place(spot(w, m + u, z(e) + up, e));
  for (const c of [-4.6, 4.6]) {
    s.bar(at(c, 0, 0), at(c, far, 0), 1.7, "boards", [0, 0, 1], 0.14, TIMBER);
    for (const e of [-0.95, 0.95])
      s.bar(at(c + e, 0, 0.2), at(c + e, far, 0.2), 0.3, "boards", [0, 0, 1], 0.34, TIMBER);
    for (let q = 0.12, k = 0; q < 0.95; q += 6.4 / far, k += 1)
      s.bar(
        at(c + (k % 2 ? 0.2 : -0.15), q * far, 0.32),
        at(c + (k % 2 ? 0.1 : -0.1), Math.min(far, q * far + 4.9), 0.32),
        0.5,
        "boards",
        [0, 0, 1],
        0.46,
        [0.17, 0.12, 0.08],
      );
    for (let e = 3; e < far; e += 4)
      for (const o of [-0.9, 0.9])
        s.bar(
          at(c + o, e, -0.1),
          place(spot(w, m + c + o * 1.35, Math.min(z(e) - 0.4, down) - 4, e)),
          0.28,
          "boards",
          [1, 0, 0],
          0.28,
          TIMBER,
        );
    d.plate(w, m + c - 1.5, m + c + 1.5, FLOOR + 0.05, FLOOR + 2.7, 0.07, "flat", DARK);
    if (detail)
      d.block(w, m + c - 1.7, m + c + 1.7, FLOOR + 2.7, FLOOR + 2.95, 0, 0.9, "boards", TIMBER, {
        top: true,
        under: true,
      });
  }
};
const sawmill = (mill: Mill) => (s: Sheet, _x: number, _y: number, detail: boolean) => {
  const { at, turn, long, wide, tone, slide, yard, turret } = mill,
    d: Draw = { ...pen(s, frameOf(turn, at)), s },
    { turned, face, place } = d,
    h = long / 2,
    v = wide / 2,
    k = wide / 18,
    eaves = 5,
    knee = 8.6 * k,
    ridge = 12.6 * k,
    sides = sidesOf(box(-h, h, -v, v));
  sides.forEach((w, q) => {
    const water = slide ? (q === 0 ? slide.side < 0 : q === 2 && slide.side > 0) : q === (yard > 0 ? 0 : 2),
      end = q % 2 === 1;
    if (end) d.plate(w, 0, w.long, -4, FLOOR, 0.12, "masonry:0", GREY);
    else
      storey(
        d,
        w,
        [0, w.long, -4, FLOOR],
        water
          ? Array.from({ length: Math.floor(long / 8) }, (_, n) => ({
              mid: 4.2 + n * 8,
              half: 1.1,
              from: -1.4,
              spring: 0,
              rise: 1.1,
              rim: 0.3,
              look: "flat",
              tone: DARK,
            }))
          : [],
        { look: "masonry:0", tone: GREY, trim: GREY, red: GREY.map((c) => c * 1.15), sash: DARK, deep: 0.7 },
        detail,
      );
    if (end) {
      gable(d, w, mill, eaves, knee, ridge, q === 3 ? [-3 * k, 3 * k] : [0], detail);
      return;
    }
    d.plate(w, 0, w.long, FLOOR, eaves, 0, "boards", tone);
    const n = Math.floor(w.long / 3.1);
    for (let e = 0; e < n; e += 1) {
      const u = ((e + 0.5) * w.long) / n;
      if (water && slide && Math.abs(Math.abs(u - w.long / 2) - 4.6) < 2.6) continue;
      if (detail) d.block(w, u - 0.72, u + 0.72, 2.45, 4.25, 0, 0.05, "plaster", TRIM, { sides: false, top: true });
      d.plate(w, u - 0.6, u + 0.6, 2.57, 4.13, 0.07, "pane:1", TRIM, true);
    }
    if (water && slide) slides(d, w, slide, detail);
  });
  for (const e of [-1, 1])
    for (const [[a, z0], [b, z1]] of [
      [
        [v + 0.7, eaves - 0.24],
        [v / 2, knee],
      ],
      [
        [v / 2, knee],
        [0, ridge],
      ],
    ]) {
      const o = h + 0.6;
      face(
        [
          [-o, e * a, z0],
          [o, e * a, z0],
          [o, e * b, z1],
          [-o, e * b, z1],
        ],
        [0, e * (z1 - z0), a - b],
        "slate",
        SHINGLE,
        [
          [0, 0, 99, -99],
          [2 * o, 0, 99, -99],
          [2 * o, a - b + z1 - z0, 99, -99],
          [0, a - b + z1 - z0, 99, -99],
        ],
      );
      if (detail)
        face(
          [
            [-o, e * a, z0 - 0.12],
            [o, e * a, z0 - 0.12],
            [o, e * b, z1 - 0.12],
            [-o, e * b, z1 - 0.12],
          ],
          [0, -e * (z1 - z0), b - a],
          "boards",
          TIMBER,
        );
    }
  const vent = box(-h * 0.55, h * 0.35, -1.3, 1.3);
  for (const w of sidesOf(vent))
    panel(
      d,
      w,
      [
        [0, ridge - 1.2],
        [w.long, ridge - 1.2],
        [w.long, ridge + 1.3],
        [0, ridge + 1.3],
      ],
      [],
      0,
      "slats",
      WORN,
      ([u, z]) => [z, u, 1, 1],
    );
  for (const e of [-1, 1])
    face(
      [
        [-h * 0.55 - 0.4, e * 1.7, ridge + 1.15],
        [h * 0.35 + 0.4, e * 1.7, ridge + 1.15],
        [h * 0.35 + 0.4, 0, ridge + 2.2],
        [-h * 0.55 - 0.4, 0, ridge + 2.2],
      ],
      [0, e * 1.05, 1.7],
      "slate",
      SHINGLE,
      [
        [0, 0, 99, -99],
        [long, 0, 99, -99],
        [long, 2, 99, -99],
        [0, 2, 99, -99],
      ],
    );
  for (const [u, e] of [
    [-h * 0.55, -1],
    [h * 0.35, 1],
  ])
    face(
      [
        [u, -1.3, ridge + 1.2],
        [u, 1.3, ridge + 1.2],
        [u, 0, ridge + 2.1],
      ],
      [e, 0],
      "boards",
      tone,
    );
  if (turret) {
    const p = [-h + 2.6, 0];
    turned(
      p,
      [
        [1.15, ridge - 1.4],
        [1.15, ridge + 0.9],
        [1.35, ridge + 1],
        [1.35, ridge + 1.2],
      ],
      4,
      "boards",
      tone,
      false,
    );
    turned(
      p,
      [
        [0.85, ridge + 1.2],
        [0.85, ridge + 2.9],
      ],
      detail ? 8 : 4,
      "slats",
      TRIM,
      false,
    );
    turned(
      p,
      [
        [1.25, ridge + 2.9],
        [0.75, ridge + 3.5],
        [0.12, ridge + 5.2],
        [0.03, ridge + 6.6],
      ],
      detail ? 8 : 4,
      "slate",
      SHINGLE,
      false,
    );
  }
  const { boiler: b, stack, burner } = plan(mill),
    house = box(...b),
    top = 4.6,
    near = yard > 0 ? b[2] : b[3],
    off = yard > 0 ? b[3] : b[2];
  for (const w of sidesOf(house)) {
    d.plate(w, 0, w.long, -4, top, 0, "brick", BRICK);
    if (detail)
      for (let u = 1.6; u < w.long - 1; u += 2.6) {
        d.plate(w, u - 0.55, u + 0.55, 1.3, 3.2, 0.03, "pane:1", TRIM, true);
        d.block(w, u - 0.7, u + 0.7, 3.2, 3.45, 0, 0.08, "plaster", TRIM);
      }
  }
  face(
    [
      [b[0] - 0.3, off + yard * 0.4, top - 0.1],
      [b[1] + 0.3, off + yard * 0.4, top - 0.1],
      [b[1] + 0.3, near, eaves + 0.6],
      [b[0] - 0.3, near, eaves + 0.6],
    ],
    [0, yard * 1.1, 7],
    "slate",
    SHINGLE,
    [
      [0, 0, 99, -99],
      [9, 0, 99, -99],
      [9, 7, 99, -99],
      [0, 7, 99, -99],
    ],
  );
  for (const w of [sidesOf(house)[1], sidesOf(house)[3]]) {
    const g: Spot[] =
      w.a[1] === near
        ? [
            [0, top],
            [0, eaves + 0.6],
            [w.long, top],
          ]
        : [
            [0, top],
            [w.long, eaves + 0.6],
            [w.long, top],
          ];
    panel(d, w, g, [], 0, "brick", BRICK);
  }
  turned(
    stack,
    detail
      ? [
          [1.75, -4],
          [1.75, 4.6],
          [1.95, 4.7],
          [1.95, 5.1],
          [1.6, 5.3],
        ]
      : [
          [1.75, -4],
          [1.6, 5.3],
        ],
    4,
    "brick",
    BRICK,
    false,
  );
  turned(
    stack,
    detail
      ? [
          [1.45, 5.3],
          [1.05, HIGH - 1.6],
          [1.3, HIGH - 1.3],
          [1.3, HIGH - 0.6],
          [1.12, HIGH - 0.4],
          [1.12, HIGH],
          [0.8, HIGH],
          [0.8, HIGH - 0.5],
          [0.01, HIGH - 0.5],
        ]
      : [
          [1.45, 5.3],
          [1.05, HIGH - 1.4],
          [1.25, HIGH - 1],
          [1.1, HIGH],
          [0.01, HIGH - 0.1],
        ],
    detail ? 14 : 6,
    "brick",
    BRICK,
  );
  if (burner) {
    turned(
      burner,
      detail
        ? [
            [3.3, -2],
            [3.3, 0.6],
            [3.15, 0.8],
            [3.1, 4.2],
            [3.2, 4.25],
            [3.2, 4.4],
            [3.05, 4.45],
            [2.95, 8.2],
            [3.05, 8.25],
            [3.05, 8.4],
            [2.9, 8.45],
            [2.8, 12.2],
            [3, 12.3],
            [3, 12.6],
            [2.75, 12.7],
            [2.5, 14],
            [1.8, 15.2],
            [0.8, 15.9],
            [0.01, 16.1],
          ]
        : [
            [3.3, -2],
            [2.8, 12.4],
            [1.8, 15.2],
            [0.01, 16.1],
          ],
      detail ? 20 : 8,
      "metal",
      RUST,
    );
    const from = place([burner[0], yard * (v - 1), eaves + 1.6]),
      to = place([burner[0], burner[1] - yard * 2.6, 11.2]);
    s.bar(from, to, 0.9, "boards", [0, 0, 1], 0.7, TIMBER);
    if (detail)
      for (const t of [0.35, 0.7]) {
        const p = from.map((q, n) => q + (to[n] - q) * t);
        s.bar([p[0], p[1], p[2] - 0.3], [p[0], p[1], -1], 0.24, "boards", [1, 0, 0], 0.24, TIMBER);
      }
  }
  const a0 = -h + (mill.deck ?? (burner ? 10 : 2)),
    a1 = h - (burner ? 13 : 14),
    e0 = yard * v,
    deck = { ...sidesOf(box(-h, h, -v, v))[yard > 0 ? 2 : 0] },
    span = yard > 0 ? [h - a1, h - a0] : [a0 + h, a1 + h];
  d.block(
    deck,
    span[0],
    span[1],
    0.95,
    1.15,
    0,
    3.4,
    "boards",
    FRESH.map((c) => c * 0.72),
    { top: true },
  );
  if (detail)
    for (let u = span[0] + 0.3; u < span[1]; u += 3.2)
      d.block(deck, u - 0.13, u + 0.13, -3, 0.95, 3, 3.26, "boards", TIMBER);
  for (let u = span[0] + 2.4, n = 0; u < span[1] - 2.4; u += 6.1, n += 1) {
    const tall = 0.5 + ((n * 0.37) % 0.6);
    s.bar(
      place([(yard > 0 ? h - u : u - h) - 2, e0 + yard * 2.1, 1.15 + tall / 2]),
      place([(yard > 0 ? h - u : u - h) + 2, e0 + yard * 2.1, 1.15 + tall / 2]),
      1.5,
      "boards",
      [0, 0, 1],
      tall,
      FRESH,
    );
  }
};
const round = ([u, v]: Point, r: number): Point[] => box(u - r, u + r, v - r, v + r);
export const SAWMILLS = MILLS.map((mill) => {
  const { at, turn, z, file, long, wide, yard } = mill,
    { place } = frameOf(turn, at),
    { boiler, stack, burner } = plan(mill),
    on = (ring: Point[]): Point[] => ring.map((p): Point => place(p).slice(0, 2)),
    deck: [number, number] = yard > 0 ? [wide / 2, wide / 2 + 3.5] : [-wide / 2 - 3.5, -wide / 2],
    [u0, u1] = [-long / 2 + (mill.deck ?? (burner ? 10 : 2)), long / 2 - (burner ? 13 : 14)];
  return {
    name: "Sawmill of the 1890s",
    file,
    x: at[0],
    y: at[1],
    z,
    r: long / 2,
    only: ["old"],
    walls: [
      box(-long / 2, long / 2, -wide / 2, wide / 2),
      box(...boiler),
      round(stack, 1.8),
      box(u0, u1, ...deck),
      ...(burner ? [round(burner, 3)] : []),
    ].map(on),
    vapour: [
      [...place(stack).slice(0, 2), z + HIGH, 1.5, 1],
      ...(burner ? [[...place(burner).slice(0, 2), z + 15.6, 1.9, 0.6]] : []),
    ],
    draw: sawmill(mill),
  };
});
