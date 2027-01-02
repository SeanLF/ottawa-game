import { column, frameOf, grown, pen, sidesOf } from "./classical-parts.ts";
import { word } from "./extruded-text.ts";
import type { sheet } from "./mesh-sheet.ts";
import { letters } from "./roof-details.ts";
import { arch, hood, pierced, spot } from "./walls.ts";

type Point = number[];
type Side = ReturnType<typeof sidesOf>[number];
type Draw = ReturnType<typeof pen>;
type Sheet = ReturnType<typeof sheet>;
interface PaneOptions {
  rise?: number;
  look?: string;
  tone?: number[];
  grid?: number[];
  sash?: number[];
  deep?: number;
  bar?: number;
}
interface HoleLike extends PaneOptions {
  u0: number;
  u1: number;
  z0: number;
  z1: number;
}
interface WallOptions {
  base?: number[];
  look?: string;
  tone?: number[];
  from?: number;
  dressed?: boolean;
}

export const COUNTY = frameOf(213.47, [598.3, 520.3]),
  LEVEL = 67.16;
const ROUGH = [0.36, 0.342, 0.3],
  SMOOTH = [0.47, 0.435, 0.36],
  ROCK = [0.32, 0.302, 0.262],
  PALE = [0.5, 0.465, 0.395],
  GAOL = [0.475, 0.45, 0.385],
  RUBBLE = [0.31, 0.3, 0.275],
  ROOF = [0.27, 0.3, 0.325],
  EDGE = [0.075, 0.085, 0.1],
  SASH = [0.66, 0.65, 0.6],
  WHITE = [0.76, 0.76, 0.73],
  BLACK = [0.02, 0.021, 0.023],
  LOUVRE = [0.16, 0.155, 0.14];
const box = (u0: number, u1: number, v0: number, v1: number): Point[] => [
  [u1, v0],
  [u1, v1],
  [u0, v1],
  [u0, v0],
];
const pane = (mid: number, wide: number, z0: number, z1: number, more: PaneOptions = {}): HoleLike => ({
  u0: mid - wide / 2,
  u1: mid + wide / 2,
  z0,
  z1,
  grid: [1, 4],
  tone: SASH,
  ...more,
});
export const mason = (s: Sheet, detail: boolean, d: Draw = pen(s, COUNTY)) => {
  const quoin = (sides: Side[], k: number, z0: number, z1: number, tone: number[], wide = 0.9, high = 0.56) => {
    if (!detail) return;
    const a = sides[k],
      b = sides[(k + 1) % sides.length],
      n = Math.round((z1 - z0) / high),
      step = (z1 - z0) / n;
    for (let q = 0; q < n; q += 1) {
      const z = z0 + q * step,
        [l, r] = q % 2 ? [wide, wide * 0.68] : [wide * 0.68, wide];
      d.block(a, a.long - l, a.long + 0.12, z + 0.05, z + step, 0, 0.12, "masonry:3", tone, { top: true, under: true });
      d.block(b, 0, r, z + 0.05, z + step, 0, 0.12, "masonry:3", tone, { top: true, under: true });
    }
  };
  const surround = (w: Side, h: HoleLike, tone: number[], out = 0) => {
    if (!detail) return;
    const { u0, u1, z0, z1, rise = 0 } = h;
    for (const [a, b] of [
      [u0 - 0.24, u0],
      [u1, u1 + 0.24],
    ])
      d.block(w, a, b, z0, z1 - rise, out, out + 0.07, "masonry:3", tone);
    if (rise) hood(d, w, h, { wide: 0.3, out: 0.09, look: "masonry:3", tone, base: out }, true);
    else
      d.block(w, u0 - 0.24, u1 + 0.24, z1, z1 + 0.34, out, out + 0.09, "masonry:3", tone, { top: true, under: true });
    d.block(w, u0 - 0.3, u1 + 0.3, z0 - 0.2, z0, out, out + 0.14, "masonry:3", tone, { top: true, under: true });
  };
  const saddle = (
    along: string,
    [a0, a1]: number[],
    mid: number,
    half: number,
    eave: number,
    ridge: number,
    wall: number[] = [a0, a1],
    edge = 0.32,
  ) => {
    const p = (a: number, c: number, z: number): Point => (along === "v" ? [mid + c, a, z] : [a, mid + c, z]),
      n = (a: number, c: number, z = 0): Point => (along === "v" ? [c, a, z] : [a, c, z]),
      rise = (ridge - eave) / half,
      up = Math.hypot(half, ridge - eave),
      long = a1 - a0;
    for (const e of [-1, 1]) {
      d.face(
        [p(a0, e * half, eave), p(a1, e * half, eave), p(a1, 0, ridge), p(a0, 0, ridge)],
        n(0, e * rise, 1),
        "metal",
        ROOF,
        [
          [0, 0, 20, -up],
          [long, 0, 20, -up],
          [long, up, 20, -up],
          [0, up, 20, -up],
        ],
      );
      d.face(
        [p(a0, e * half, eave - edge), p(a1, e * half, eave - edge), p(a1, e * half, eave), p(a0, e * half, eave)],
        n(0, e),
        "metal",
        EDGE,
      );
      d.face(
        [
          p(a0, e * half, eave - edge),
          p(a1, e * half, eave - edge),
          p(a1, e * (half - 1), eave - edge),
          p(a0, e * (half - 1), eave - edge),
        ],
        [0, 0, -1],
        "metal",
        EDGE,
      );
      for (const [a, b, m] of [
        [a0, wall[0], -1],
        [a1, wall[1], 1],
      ]) {
        d.face(
          [p(a, e * half, eave - edge), p(a, e * half, eave), p(a, 0, ridge), p(a, 0, ridge - edge)],
          n(m, 0),
          "metal",
          EDGE,
        );
        if (Math.abs(a - b) > 0.05)
          d.face(
            [p(a, e * half, eave - edge), p(a, 0, ridge - edge), p(b, 0, ridge - edge), p(b, e * half, eave - edge)],
            n(0, -e * rise, -1),
            "masonry:3",
            SMOOTH,
          );
      }
    }
  };
  const gable = (w: Side, z: number, high: number, lift: number, look: string, tone: number[]) => {
    const p = [
      [0, z],
      [w.long, z],
      [w.long, z + lift],
      [w.long / 2, z + lift + high],
      [0, z + lift],
    ];
    d.face(
      p.map(([u, q]) => spot(w)(u, 0, q)),
      w.n,
      look,
      tone,
      p.map(([u, q]) => [u, q, w.long, 1]),
    );
  };
  const rake = (w: Side, z: number, high: number, wide: number, out: number, tone: number[]) => {
    const p = spot(w),
      m = w.long / 2,
      t = (wide * m) / high;
    for (const e of [-1, 1])
      d.face(
        [p(m + e * m, out, z), p(m, out, z + high), p(m, out, z + high - wide), p(m + e * (m - t), out, z)],
        w.n,
        "masonry:3",
        tone,
      );
  };
  const stack = (u: number, v: number, z0: number, z1: number, a: number, b: number, tone: number[]) => {
    const r = box(u - a / 2, u + a / 2, v - b / 2, v + b / 2);
    for (const w of sidesOf(r)) d.plate(w, 0, w.long, z0, z1 - 0.3, 0, "masonry:3", tone);
    if (detail) {
      d.belt(r, z0, z0 + 0.7, 0.16, "masonry:3", tone);
      d.belt(r, z1 - 0.95, z1 - 0.75, 0.12, "masonry:3", tone);
    }
    d.belt(r, z1 - 0.55, z1 - 0.15, 0.32, "masonry:3", tone);
    d.lid(grown(r, 0.32), z1 - 0.15, "flat");
  };
  const steps = (w: Side, u0: number, u1: number, z0: number, z1: number, deep: number, tone: number[]) => {
    const n = detail ? Math.round((z1 - z0) / 0.18) : 3;
    for (let k = 0; k < n; k += 1)
      d.block(
        w,
        u0,
        u1,
        k ? z0 + ((z1 - z0) * k) / n : z0 - 1,
        z0 + ((z1 - z0) * (k + 1)) / n,
        0,
        deep * (1 - k / n),
        "masonry:3",
        tone,
        { top: true },
      );
  };
  return { d, quoin, surround, saddle, gable, rake, stack, steps };
};

const WEST = box(-12, 0, 1, 21.5),
  EAST = box(-40.4, -30, 2.7, 21.5),
  CORE = box(-30.6, -11.6, 0.2, 24.3),
  BAY = box(-25.2, -17, -3.6, 0.5),
  LOW = box(-56.8, -44, -8.9, 9),
  BACK = box(-56, -40, 8, 24.2),
  HALL = [
    [-9.3, 26.3],
    [-9.3, 43.7],
    [-54.5, 44.1],
    [-55.4, 24.1],
    [-12, 24.1],
    [-12, 26.3],
  ];
export const STEPS = [box(-24.6, -17.6, -10.2, -3.6), BAY, box(0, 2.7, 8.6, 13.9)];
export const court = (s: Sheet, _x: number, _y: number, detail: boolean) => {
  const { d, quoin, surround, saddle, gable, rake, stack, steps } = mason(s, detail),
    FLOOR = 1.9;
  const wall = (
    w: Side,
    to: number,
    holes: HoleLike[],
    { base = ROCK, look = "masonry:0", tone = ROUGH, from = -3, dressed = true }: WallOptions = {},
  ) => {
    pierced(
      d,
      w,
      {
        from,
        to,
        skins: [
          [FLOOR, "masonry:0", base],
          [to, look, tone],
        ],
        holes,
        deep: 0.26,
      },
      detail,
    );
    if (dressed) for (const h of holes) if (h.z0 > FLOOR) surround(w, h, SMOOTH);
  };
  const two = (at: number[], wide = 1.15) => at.flatMap((u) => [pane(u, wide, 2.5, 5.75), pane(u, wide, 7.95, 10.95)]),
    low = (at: number[]): HoleLike[] => (detail ? at.map((u) => pane(u, 0.95, 0.75, 1.55, { grid: [2, 1] })) : []);
  const [w, e, c, b] = [WEST, EAST, CORE, BAY].map(sidesOf);
  wall(w[0], 12.3, [
    ...two([2.55, 5.65, 14.85, 17.95]),
    pane(10.25, 1.2, 7.95, 10.95),
    pane(9.6, 1.25, FLOOR + 0.02, 4.5, {
      look: "boards",
      tone: [0.1, 0.095, 0.085],
      grid: [2, 1],
      sash: [0.05, 0.048, 0.043],
    }),
    ...low([2.55, 5.65, 14.85, 17.95]),
  ]);
  wall(w[1], 12.3, [...two([3.6, 7.2]), ...low([3.6, 7.2])]);
  wall(w[3], 12.3, two([3.3, 5.9, 8.5], 0.95));
  wall(e[3], 12.1, two([1.9, 4.5, 7.1], 0.95));
  wall(e[2], 12.1, two([16.6], 0.95));
  const outer: [Point[], number][] = [
    [WEST, 12.3],
    [EAST, 12.1],
  ];
  for (const [ring, top] of outer) {
    if (detail) {
      d.belt(ring, FLOOR - 0.3, FLOOR, 0.14, "masonry:3", SMOOTH);
      d.belt(ring, 7.1, 7.42, 0.13, "masonry:3", SMOOTH);
    }
    d.belt(ring, top - 0.55, top, 0.3, "masonry:3", SMOOTH);
    d.belt(ring, top, top + 0.34, 0.62, "metal", EDGE);
  }
  for (const k of [0, 3])
    for (const [z0, z1] of [
      [FLOOR, 7.1],
      [7.42, 11.75],
    ])
      quoin(w, k, z0, z1, SMOOTH);
  for (const [z0, z1] of [
    [FLOOR, 7.1],
    [7.42, 11.55],
  ])
    quoin(e, 2, z0, z1, SMOOTH);
  const lean = (ring: Point[], z: number, u: number, top: number, v0: number, v1: number) => {
    const o = grown(ring, 0.62),
      side = Math.sign(o[0][0] - u) === 1 && Math.abs(o[0][0] - u) > Math.abs(o[2][0] - u) ? 0 : 2,
      out = side ? o[2][0] : o[0][0],
      m = Math.sign(out - u),
      a = Math.min(...o.map((p) => p[1])),
      q = Math.max(...o.map((p) => p[1])),
      long = Math.hypot(out - u, top - z),
      f = (p: Point[], n: Point) =>
        d.face(
          p,
          n,
          "metal",
          ROOF,
          p.map(([r, t]) => [n[0] ? t : r, 0, 20, -long]),
        );
    f(
      [
        [out, a, z],
        [out, q, z],
        [u, v1, top],
        [u, v0, top],
      ],
      [m * (top - z), 0, Math.abs(out - u)],
    );
    f(
      [
        [out, a, z],
        [u, a, z],
        [u, v0, top],
      ],
      [0, z - top, v0 - a],
    );
    f(
      [
        [out, q, z],
        [u, q, z],
        [u, v1, top],
      ],
      [0, top - z, q - v1],
    );
  };
  lean(WEST, 12.64, -11.6, 15, 6, 16.6);
  lean(EAST, 12.44, -30.6, 14.8, 7.5, 16.6);
  if (detail) {
    for (const [a, z] of [
      [7.35, 9.65],
      [10.85, 13.15],
    ]) {
      d.block(w[0], a, z, 7.6, 11.75, 0, 0.12, "masonry:3", SMOOTH);
      d.block(w[0], a, z, FLOOR, 7.1, 0, 0.12, "masonry:3", SMOOTH);
    }
    d.block(w[0], 9.65, 10.85, 11.29, 11.75, 0, 0.12, "masonry:3", SMOOTH, { sides: false, under: true });
  }

  const vent = (u: number): HoleLike =>
      pane(u, 1.25, 16.1, 17.6, { look: "boards", tone: LOUVRE, grid: [1, 7], sash: SMOOTH }),
    tall = (u: number): HoleLike[] => [pane(u, 1.15, 2.5, 5.9), pane(u, 1.45, 8.5, 13), vent(u)];
  wall(c[0], 18.6, [4.4, 11.6, 19].map(vent));
  wall(c[2], 18.6, [5.1, 12.5, 19.7].map(vent));
  wall(c[1], 18.6, []);
  wall(c[3], 18.6, [...tall(3.1), ...tall(15.9)]);
  if (detail) {
    d.belt(CORE, FLOOR - 0.3, FLOOR, 0.14, "masonry:3", SMOOTH, (k) => k === 3);
    d.belt(CORE, 7.1, 7.5, 0.2, "masonry:3", SMOOTH, (k) => k === 3);
    d.belt(CORE, 14.55, 15.05, 0.32, "masonry:3", SMOOTH);
    d.belt(CORE, 15.6, 15.8, 0.1, "masonry:3", SMOOTH);
  }
  d.belt(CORE, 18.1, 18.6, 0.32, "masonry:3", SMOOTH);
  d.belt(CORE, 18.6, 18.95, 0.55, "masonry:3", SMOOTH);
  for (const k of [0, 2, 3])
    for (const [z0, z1] of [
      [FLOOR, 7.1],
      [7.5, 14.5],
    ])
      if (k !== 0 || z0 > 7) quoin(c, k, z0, z1, SMOOTH);
  const quoins: [number, number[]][] = [
    [0, [0.6, 7.6, 8.6, 14.8, 15.8, 23.5]],
    [2, [0.6, 8.4, 9.4, 15.6, 16.6, 23.5]],
    [3, [0.6, 5.2, 13.8, 18.4]],
  ];
  if (detail)
    for (const [k, list] of quoins)
      for (const u of list) d.block(c[k], u - 0.4, u + 0.4, 15.05, 18.1, 0, 0.14, "masonry:3", SMOOTH);
  const rise = 2 / 10.15;
  saddle("v", [-0.5, 25], -21.1, 10.15, 19.3, 21.35, [0.2, 24.3]);
  for (const k of [1, 3]) {
    gable(c[k], 18.95, 9.5 * rise, 0.17, "masonry:3", SMOOTH);
    if (detail) rake(c[k], 19.12, 9.5 * rise, 0.42, 0.16, SMOOTH);
  }
  for (const [u, v] of [
    [-13.7, 8.4],
    [-13.7, 15.2],
    [-28.5, 9],
    [-28.5, 15.4],
  ])
    stack(u, v, 18.9, 23, 1.7, 2.1, SMOOTH);

  const gate = pane(4.1, 2.1, FLOOR, 6.15, { rise: 1.05, grid: [2, 1], tone: [0.055, 0.065, 0.06], deep: 0.7 }),
    light = pane(4.1, 1.5, 9.35, 13.2, { rise: 0.75, grid: [2, 3], deep: 0.35 }),
    slim = [pane(2, 1, 2.5, 5.75), pane(2, 1, 8.9, 12.6)],
    ashlar = { look: "masonry:3", tone: SMOOTH, dressed: false };
  wall(b[3], 14.3, [gate, light], ashlar);
  wall(b[0], 14.3, slim, ashlar);
  wall(b[2], 14.3, slim, ashlar);
  d.belt(BAY, 7.15, 7.6, 0.24, "masonry:3", SMOOTH);
  d.belt(BAY, 7.6, 8.25, 0.62, "masonry:3", SMOOTH);
  d.belt(BAY, 14.3, 14.75, 0.2, "masonry:3", SMOOTH);
  d.belt(BAY, 14.75, 15.05, 0.5, "masonry:3", SMOOTH);
  saddle("v", [-4.25, 0.2], -21.1, 4.75, 15.4, 17.35, [-3.6, 0.2], 0.26);
  gable(b[3], 15.05, 4.1 * 0.41, 0.36, "masonry:3", SMOOTH);
  if (detail) {
    rake(b[3], 15.41, 4.1 * 0.41, 0.36, 0.3, SMOOTH);
    d.belt(BAY, FLOOR - 0.3, FLOOR + 0.45, 0.2, "masonry:3", SMOOTH, (k) => k !== 3);
    for (const [u0, u1] of [
      [0, 2.9],
      [5.3, 8.2],
    ])
      d.block(b[3], u0, u1, FLOOR - 0.3, FLOOR + 0.45, 0, 0.2, "masonry:3", SMOOTH, { top: true });
    for (const u of [0.42, 1.5, 6.7, 7.78])
      for (const [z0, z1] of [
        [FLOOR + 0.45, 7.15],
        [8.25, 14.3],
      ]) {
        d.block(b[3], u - 0.32, u + 0.32, z0, z1, 0, 0.2, "masonry:3", SMOOTH);
        d.block(b[3], u - 0.4, u + 0.4, z1 - 0.45, z1, 0, 0.3, "masonry:3", SMOOTH, { under: true });
        for (const t of [0.22, 0.42, 0.62])
          d.block(
            b[3],
            u - 0.36,
            u + 0.36,
            z0 + (z1 - z0) * t,
            z0 + (z1 - z0) * t + 0.42,
            0.2,
            0.28,
            "masonry:0",
            SMOOTH,
            { top: true, under: true },
          );
      }
    const hoods: [HoleLike, number][] = [
      [gate, 0.62],
      [light, 0.4],
    ];
    for (const [h, wide] of hoods) {
      hood(d, b[3], h, { wide, out: 0.14, look: "masonry:3", tone: SMOOTH }, true);
      d.block(b[3], 3.88, 4.32, h.z1 - 0.05, h.z1 + wide + 0.22, 0, 0.3, "masonry:3", SMOOTH, {
        top: true,
        under: true,
      });
    }
    for (const [u0, u1, z] of [
      [1.9, 3.05, 5],
      [5.15, 6.3, 5],
      [1.9, 3.35, 12.4],
      [4.85, 6.3, 12.4],
    ])
      d.block(b[3], u0, u1, z, z + 0.24, 0, 0.12, "masonry:3", SMOOTH, { top: true, under: true });
    d.block(b[3], 3.1, 5.1, 9.12, 9.35, 0, 0.16, "masonry:3", SMOOTH, { top: true, under: true });
    const p = d.place(spot(b[3])(4.1, 0.02, 0)),
      n = d.way([0, -1]);
    letters(
      s,
      {
        at: p.slice(0, 2),
        face: (Math.atan2(n[1], n[0]) * 180) / Math.PI,
        from: 15.42,
        out: 0.05,
        look: "masonry:3",
        tone: SMOOTH.map((v) => v * 0.6),
      },
      word("1871", 0.44),
      true,
    );
  }
  steps({ ...b[3], a: [-25.2, -5.2], b: [-17, -5.2] }, 1.2, 7, -0.9, FLOOR, 5, ROCK);
  d.block(b[3], 1.2, 7, -2, FLOOR, 0, 1.6, "masonry:3", ROCK, { top: true });
  for (const [u0, u1] of [
    [0.6, 1.2],
    [7, 7.6],
  ]) {
    d.block(b[3], u0, u1, -2, FLOOR + 0.35, 0, 1.9, "masonry:0", ROCK, { top: true });
    d.block(b[3], u0, u1, -2, 0.55, 1.9, 5.2, "masonry:0", ROCK, { top: true });
  }

  const porch = { ...w[0], a: [0, 8.65], b: [0, 13.85], long: 5.2 },
    face = { ...porch, a: [2.5, 8.65], b: [2.5, 13.85] };
  d.block(porch, 0, 5.2, -2, FLOOR, 0, 2.6, "masonry:0", ROCK, { top: true });
  d.block(porch, 0.1, 5.1, 5.05, 5.75, 0, 2.5, "plaster", WHITE, { under: true });
  d.block(porch, -0.1, 5.3, 5.75, 5.93, 0, 2.7, "plaster", WHITE, { under: true });
  for (const q of detail ? [0.4, 1.05, 4.15, 4.8] : [0.4, 4.8])
    column(d, [2.2, 8.65 + q], FLOOR, 5.05, 0.2, [1, 0], WHITE, detail);
  gable(face, 5.93, 0.95, 0.03, "plaster", WHITE);
  saddle("u", [-0.1, 2.85], 11.25, 2.85, 6, 7.05, [0, 2.5], 0.14);

  const plain = (ring: Point[], top: number, rows: number[][], on: number[]) =>
    sidesOf(ring).forEach((q, k) => {
      const n = Math.floor(q.long / 3.4);
      pierced(
        d,
        q,
        {
          from: -3,
          to: top,
          skins: [[top, "masonry:0", PALE]],
          holes: on.includes(k)
            ? rows.flatMap(([z0, z1]) =>
                Array.from({ length: n }, (_, m) =>
                  pane(((m + 0.5) * q.long) / n, 1.7, z0, z1, { grid: [2, 1], tone: EDGE }),
                ),
              )
            : [],
        },
        detail,
      );
    });
  plain(
    LOW,
    9.4,
    [
      [1.6, 3.4],
      [5.4, 7.2],
    ],
    [0, 3],
  );
  d.belt(LOW, 9.1, 9.6, 0.2, "metal", EDGE);
  d.lid(LOW, 9.4, "flat");
  plain(BACK, 12.4, [], []);
  d.belt(BACK, 12.2, 12.7, 0.1, "metal", EDGE);
  d.lid(BACK, 12.4, "flat");
  const hall = sidesOf(HALL),
    [north] = hall,
    slits = [8.8, 11.6, 14.5].map((u) => pane(u, 0.46, 4.2, 10.3, { grid: [1, 4], tone: EDGE, deep: 0.3 })),
    TOP = 17.3,
    FOOT = 3.6;
  hall.forEach((q, k) =>
    pierced(d, q, { from: k ? -3 : FOOT, to: TOP, skins: [[TOP, "masonry:0", PALE]], holes: k ? [] : slits }, detail),
  );
  d.belt(HALL, TOP, TOP + 0.22, 0.08, "metal", EDGE);
  d.lid(HALL, 16.7, "flat");
  const crown = box(-42, -12.4, 24.3, 28.5);
  for (const q of sidesOf(crown)) d.plate(q, 0, q.long, 16.7, 18.2, 0, "metal", ROOF);
  d.lid(crown, 18.2, "flat");
  d.plate(north, 0, north.long, -3, FOOT, -0.25, "curtain:2");
  d.block(north, 0, north.long, FOOT - 0.45, FOOT, -0.25, 0.02, "metal", BLACK, { under: true });
  d.block(north, 3.6, 13, 2.35, 2.95, -0.25, 1.1, "metal", BLACK, { top: true, under: true });
  for (const [u0, u1] of [
    [3.6, 4],
    [12.6, 13],
  ])
    d.block(north, u0, u1, -2.4, 2.35, -0.25, 1.1, "metal", BLACK);
  const at = spot(north),
    oval = (r: number, out: number, look: string, tone: number[]) =>
      d.face(
        Array.from({ length: 20 }, (_, k) => {
          const t = (k / 20) * Math.PI * 2,
            c = Math.cos(t),
            q = Math.sin(t),
            f = 1 / (Math.abs(c) ** 3 + Math.abs(q) ** 3) ** (1 / 3);
          return at(3.4 + c * f * 0.95 * r, out, 7.3 + q * f * 1.08 * r);
        }),
        north.n,
        look,
        tone,
      );
  oval(1, 0.12, "bronze", [0.075, 0.125, 0.105]);
  if (detail) {
    oval(0.93, 0.14, "bronze", [0.06, 0.1, 0.085]);
    for (let u = 1.4; u < north.long; u += 1.45)
      d.block(north, u - 0.05, u + 0.05, -2.4, FOOT - 0.45, -0.25, -0.13, "metal", BLACK);
  }
};

const HEAD = box(-14, 0.2, 45.3, 61),
  CELLS = box(-41, -14, 46.2, 61.6),
  ATTIC = box(-41, -14, 47, 60.8),
  END = box(-50.5, -41, 49.2, 59.2);
const YARD = [
    [676.6, 497.3],
    [685, 484.4],
    [671.4, 471.9],
    [656.2, 459.4],
    [645.6, 453.2],
    [641.2, 460.2],
    [634.7, 470.6],
  ],
  CREST = 6.4;
export const RAMPART = YARD.slice(1).map((b, k) => {
  const a = YARD[k],
    l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    n = [((b[1] - a[1]) / l) * 0.4, ((a[0] - b[0]) / l) * 0.4];
  return [
    [a[0] + n[0], a[1] + n[1]],
    [b[0] + n[0], b[1] + n[1]],
    [b[0] - n[0], b[1] - n[1]],
    [a[0] - n[0], a[1] - n[1]],
  ];
});
export const PORCH = box(0.2, 3.4, 51.5, 58.3);
export const gaol = (s: Sheet, _x: number, _y: number, detail: boolean) => {
  const { d, quoin, surround, saddle, gable, rake, stack, steps } = mason(s, detail),
    EAVES = 12.95,
    BAND = 5.4,
    h = sidesOf(HEAD);
  const wall = (w: Side, to: number, holes: HoleLike[], tone = GAOL, from = -3) => {
    pierced(d, w, { from, to, skins: [[to, "masonry:3", tone]], holes, deep: 0.3 }, detail);
    for (const q of holes)
      surround(
        w,
        q,
        tone.map((v) => v * 1.06),
      );
  };
  const bent = { rise: 0.17, grid: [2, 3] },
    tier = (u: number, round = false): HoleLike[] => [
      pane(u, 1.15, 6.6, 8.85, round ? { rise: 0.57, grid: [2, 2] } : bent),
      pane(u, 1.15, 9.7, 11.75, bent),
    ],
    ground = (u: number): HoleLike => pane(u, 1.15, 2.3, 4.6, bent);
  wall(h[0], EAVES, [
    ...[3.5, 12.2].flatMap((u) => [ground(u), ...tier(u)]),
    ...tier(7.85, true),
    pane(7.85, 1.3, 1.72, 4.2, {
      rise: 0.65,
      look: "boards",
      tone: [0.06, 0.09, 0.075],
      grid: [2, 1],
      sash: [0.03, 0.045, 0.037],
    }),
  ]);
  wall(h[1], EAVES, tier(10.8));
  wall(h[2], EAVES, []);
  wall(
    h[3],
    EAVES,
    [2.7, 10.6].flatMap((u) => [ground(u), ...tier(u)]),
  );
  if (detail) d.belt(HEAD, BAND, BAND + 0.36, 0.18, "masonry:3", GAOL);
  d.belt(HEAD, EAVES - 0.55, EAVES, 0.3, "masonry:3", GAOL);
  d.belt(HEAD, EAVES, EAVES + 0.35, 0.66, "masonry:3", GAOL);
  for (const k of [0, 3]) {
    quoin(h, k, 0.2, BAND, GAOL, 1.7, 0.62);
    quoin(h, k, BAND + 0.36, EAVES - 0.55, GAOL, 0.85, 0.5);
  }
  const low = grown(HEAD, 0.6),
    high = grown(HEAD, -0.75),
    Z0 = EAVES + 0.35,
    Z1 = 16.2,
    mansard = sidesOf(low),
    top = sidesOf(high);
  mansard.forEach((m, k) => {
    const t = top[k],
      n = [m.n[0] * (Z1 - Z0), m.n[1] * (Z1 - Z0), 1.35],
      up = Math.hypot(1.35, Z1 - Z0);
    d.face(
      [
        [...m.a, Z0],
        [...m.b, Z0],
        [...t.b, Z1],
        [...t.a, Z1],
      ],
      n,
      "metal",
      ROOF,
      [
        [0, 0, 20, -up],
        [m.long, 0, 20, -up],
        [m.long - 1.35, up, 20, -up],
        [1.35, up, 20, -up],
      ],
    );
    if (detail)
      for (let q = 1, c = Math.round(m.long / 0.62); q < c; q += 1) {
        const u = (q * m.long) / c,
          v = Math.min(1, Math.max(0, (u - 1.35) / t.long)),
          a = [m.a[0] + m.way[0] * u, m.a[1] + m.way[1] * u, Z0],
          b = [t.a[0] + t.way[0] * v * t.long, t.a[1] + t.way[1] * v * t.long, Z1];
        if (u > 1.35 && u < m.long - 1.35)
          s.bar(
            d.place(a),
            d.place(b),
            0.05,
            "metal",
            d.way(n).map((v) => v / Math.hypot(...n)),
            0.1,
            ROOF.map((v) => v * 0.82),
          );
      }
  });
  d.belt(high, Z1 - 0.06, Z1 + 0.14, 0.1, "metal", ROOF);
  const ridge = [
      [-6.9, 50.2, 17.4],
      [-6.9, 56.1, 17.4],
    ],
    [p0, p1, p2, p3] = high.map((p) => [...p, Z1 + 0.14]);
  const roofFaces: [Point[], Point][] = [
    [
      [p0, p1, ridge[1], ridge[0]],
      [1, 0, 6],
    ],
    [
      [p1, p2, ridge[1]],
      [0, 1, 4],
    ],
    [
      [p2, p3, ridge[0], ridge[1]],
      [-1, 0, 6],
    ],
    [
      [p3, p0, ridge[0]],
      [0, -1, 4],
    ],
  ];
  for (const [p, n] of roofFaces) d.face(p, n, "metal", ROOF);
  const dormer = (w: Side, u: number, great = false) => {
    const wide = great ? 1.7 : 1.25,
      z = great ? 15.95 : 15.6,
      at = spot(w),
      out = -0.02,
      hole = pane(u, great ? 0.95 : 0.62, 13.95, great ? 15.75 : 15.2, { rise: great ? 0.47 : 0.31 }),
      glass = [[hole.u0, hole.z0], [hole.u1, hole.z0], ...arch(hole, 0, detail ? 10 : 6).reverse()],
      flat = (p: Point[], o: number, look: string, tone: number[]) =>
        d.face(
          p.map(([a, q]) => at(a, o, q)),
          w.n,
          look,
          tone,
          p.map(([a, q]) => [a - hole.u0, q - hole.z0, hole.u1 - hole.u0, hole.z1 - hole.z0]),
        );
    d.block(w, u - wide / 2, u + wide / 2, Z0 - 0.1, z, -1.6, out, "masonry:3", GAOL);
    flat(glass, out + 0.02, "pane:1", SASH);
    d.block(w, u - wide / 2 - 0.2, u + wide / 2 + 0.2, z, z + 0.2, -1.6, out + 0.24, "masonry:3", GAOL, {
      top: true,
      under: true,
    });
    if (detail) {
      hood(d, w, hole, { wide: 0.2, out: 0.08, look: "masonry:3", tone: GAOL, base: out }, true);
      d.block(w, hole.u0 - 0.2, hole.u1 + 0.2, hole.z0 - 0.16, hole.z0, out, out + 0.14, "masonry:3", GAOL, {
        top: true,
        under: true,
      });
    }
    const half = wide / 2 + 0.2,
      head = great
        ? arch({ u0: u - half, u1: u + half, z1: z + 1.05, rise: 0.85 }, 0, detail ? 10 : 6)
        : [
            [u - half, z + 0.2],
            [u, z + 0.72],
            [u + half, z + 0.2],
          ];
    d.face(
      head.map(([a, q]) => at(a, out + 0.2, q)),
      w.n,
      "masonry:3",
      GAOL,
      head.map(([a, q]) => [a, q, w.long, 1]),
    );
    for (let k = 1; k < head.length; k += 1) {
      const [[a, p], [b, q]] = [head[k - 1], head[k]],
        l = Math.hypot(b - a, q - p) || 1;
      d.face(
        [at(a, out + 0.24, p), at(b, out + 0.24, q), at(b, -2.4, q), at(a, -2.4, p)],
        [(-w.way[0] * (q - p)) / l, (-w.way[1] * (q - p)) / l, (b - a) / l],
        "masonry:3",
        GAOL,
      );
    }
    if (great && detail)
      for (const e of [-1, 1]) {
        const m = u + e * (wide / 2 + 0.22);
        d.block(w, m - 0.2, m + 0.2, Z0 - 0.1, 14.5, -0.8, 0.16, "masonry:3", GAOL, { top: true });
        d.block(w, m - 0.15, m + 0.15, 14.5, z, -0.8, 0.02, "masonry:3", GAOL);
      }
  };
  dormer(h[0], 3.3);
  dormer(h[0], 7.85, true);
  dormer(h[0], 12.4);
  const sides: [number, number[]][] = [
    [1, [3, 11.2]],
    [3, [3, 11.2]],
  ];
  for (const [k, list] of sides) for (const u of list) dormer(h[k], u);
  for (const v of [46.7, 59.6]) stack(-6.9, v, 13.2, 19.6, 2.1, 1.7, GAOL);

  const room = (u: number): HoleLike[] =>
      [
        [6, 7.7],
        [8.5, 10.5],
      ].map(([z0, z1]) => pane(u, 0.8, z0, z1, { grid: [4, 1], tone: LOUVRE, sash: BLACK, bar: 0.04 })),
    eye = (u: number): HoleLike => pane(u, 0.55, 12.2, 13.25, { rise: 0.27, grid: [1, 1] }),
    row = [1.6, 4, 6.4, 8.8, 11.2, 15.8, 18.2, 20.6, 23, 25.4],
    cells = sidesOf(CELLS),
    attic = sidesOf(ATTIC);
  for (const k of [1, 3]) {
    pierced(
      d,
      cells[k],
      { from: -3, to: 11.2, skins: [[11.2, "masonry:3", ROUGH]], holes: row.flatMap(room), deep: 0.25 },
      detail,
    );
    pierced(
      d,
      attic[k],
      { from: 11.2, to: 13.7, skins: [[13.7, "masonry:3", ROUGH]], holes: row.map(eye), deep: 0.2 },
      detail,
    );
    const [c, a] = [cells[k], attic[k]];
    d.face(
      [
        [...c.a, 11.25],
        [...c.b, 11.25],
        [...a.b, 11.85],
        [...a.a, 11.85],
      ],
      [c.n[0] * 0.6, c.n[1] * 0.6, 0.8],
      "metal",
      ROOF,
    );
    if (detail) {
      d.block(c, 0, c.long, 10.95, 11.25, 0, 0.18, "masonry:3", GAOL, { top: true, under: true });
      d.block(c, 13, 14, -1, 10.95, 0, 0.16, "masonry:3", ROUGH);
      d.block(a, 0, a.long, 13.4, 13.7, 0, 0.2, "masonry:3", GAOL, { under: true });
    }
  }
  d.plate(cells[2], 0, cells[2].long, -3, 11.2, 0, "masonry:3", ROUGH);
  d.plate(attic[2], 0, attic[2].long, 11.2, 13.7, 0, "masonry:3", ROUGH);
  gable(attic[2], 13.7, 2.95, 0.18, "masonry:3", ROUGH);
  saddle("u", [-41.4, -13], 53.9, 7.35, 13.95, 17.1, [-41, -14], 0.26);
  for (const u of [-16.2, -28.2, -39.6]) for (const v of [47.5, 60.3]) stack(u, v, 13.4, 18.2, 1.3, 1.1, GAOL);

  const end = sidesOf(END),
    blind = pane(5, 3.9, 6.6, 12, { rise: 1.95, look: "boards", tone: [0.22, 0.235, 0.24], grid: [1, 0], deep: 0.2 });
  end.forEach((w, k) =>
    pierced(d, w, { from: -3, to: 13.4, skins: [[13.4, "masonry:3", ROUGH]], holes: k === 2 ? [blind] : [] }, detail),
  );
  d.belt(END, 13.05, 13.4, 0.26, "masonry:3", GAOL);
  saddle("u", [-51, -40.8], 54.2, 5.55, 13.75, 16.3, [-50.5, -41], 0.24);
  gable(end[2], 13.4, 2.3, 0.36, "masonry:3", ROUGH);
  if (detail) {
    hood(d, end[2], blind, { wide: 0.45, out: 0.08, look: "masonry:3", tone: GAOL }, true);
    rake(end[2], 13.76, 2.3, 0.4, 0.2, GAOL);
    const p = spot(end[2]);
    for (const u of [1.5, 8.5])
      d.face(
        Array.from({ length: 14 }, (_, k) =>
          p(u + Math.cos((k / 7) * Math.PI) * 0.36, 0.03, 11.9 + Math.sin((k / 7) * Math.PI) * 0.36),
        ),
        end[2].n,
        "boards",
        LOUVRE,
      );
  }

  const FLOOR = 1.7,
    front = h[0],
    [m, r] = [7.85, 1.65];
  d.block(front, m - r, m + r, -2, FLOOR, 0, 3.2, "masonry:0", ROUGH, { top: true });
  d.block(front, m + r, m + 5, -2, FLOOR, 0, 2.3, "masonry:0", ROUGH, { top: true });
  steps({ ...front, a: [3.4, 45.3], b: [3.4, 61] }, m - 1.3, m + 1.3, 0.5, FLOOR, 1.7, ROUGH);
  for (const [u, o] of [
    [m - r + 0.2, 3],
    [m - r + 0.75, 3],
    [m + r - 0.75, 3],
    [m + r - 0.2, 3],
    [m + 3.2, 2.1],
    [m + 4.8, 2.1],
  ])
    d.turned(
      [0.2 + o, 45.3 + u],
      detail
        ? [
            [0.2, FLOOR],
            [0.2, FLOOR + 0.15],
            [0.15, FLOOR + 0.25],
            [0.13, 3.95],
            [0.2, 4.05],
            [0.2, 4.2],
          ]
        : [
            [0.16, FLOOR],
            [0.14, 4.2],
          ],
      detail ? 12 : 5,
      "plaster",
      WHITE,
    );
  d.block(front, m - r, m + r, 4.2, 4.6, 0, 3.2, "plaster", WHITE, { under: true });
  d.block(front, m + r, m + 5, 4.2, 4.6, 0, 2.3, "plaster", WHITE, { under: true });
  const at = spot(front),
    bow = arch({ u0: m - r - 0.15, u1: m + r + 0.15, z1: 5.75, rise: 1.15 }, 0, detail ? 10 : 6),
    inner = arch({ u0: m - r + 0.2, u1: m + r - 0.2, z1: 5.45, rise: 0.85 }, 0, detail ? 10 : 6);
  d.face(
    bow.map(([u, z]) => at(u, 3.2, z)),
    front.n,
    "plaster",
    WHITE,
  );
  d.face(
    inner.map(([u, z]) => at(u, 3.22, z)),
    front.n,
    "plaster",
    WHITE.map((v) => v * 0.72),
  );
  for (let k = 1; k < bow.length; k += 1) {
    const [[a, p], [b, q]] = [bow[k - 1], bow[k]],
      l = Math.hypot(b - a, q - p) || 1;
    d.face(
      [at(a, 3.4, p), at(b, 3.4, q), at(b, 0, q), at(a, 0, p)],
      [(-front.way[0] * (q - p)) / l, (-front.way[1] * (q - p)) / l, (b - a) / l],
      "metal",
      ROOF,
    );
  }
  d.face(
    [at(m + r, 2.5, 4.6), at(m + 5.2, 2.5, 4.6), at(m + 4.2, 0, 5.4), at(m + r, 0, 5.4)],
    [0.8, 0, 2.5],
    "metal",
    ROOF,
  );
  d.face([at(m + 5.2, 2.5, 4.6), at(m + 5.2, 0, 4.6), at(m + 4.2, 0, 5.4)], [0, 0.8, 1], "metal", ROOF);

  const g = pen(s, frameOf(0, [0, 0]));
  RAMPART.forEach((ring, k) => {
    for (const w of sidesOf(ring)) g.plate(w, 0, w.long, -3, CREST, 0, "masonry:0", RUBBLE);
    g.belt(ring, CREST, CREST + 0.26, 0.12, "masonry:3", GAOL);
    g.lid(grown(ring, 0.12), CREST + 0.26, "flat");
    if (k === 4) {
      const gates: [Side, number][] = [
        [sidesOf(ring)[0], 7],
        [sidesOf(ring)[2], 1.27],
      ];
      for (const [w, u] of gates) {
        g.plate(w, u - 0.75, u + 0.75, 0.2, 3, 0.04, "boards", BLACK);
        if (detail)
          for (const e of [-1, 1])
            g.block(w, u + e * 0.95 - 0.2, u + e * 0.95 + 0.2, 0, 3.3, 0, 0.1, "masonry:3", GAOL, { top: true });
      }
    }
  });
};
