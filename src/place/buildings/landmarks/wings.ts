import { FRAME, IRON, RUBBLE, SASH, SLATE, STONE, TRIM } from "./centre-block.ts";
import { pen, sidesOf } from "./classical-parts.ts";
import { panel, pointed, spot, storey } from "./gothic.ts";
import type { sheet } from "./mesh-sheet.ts";

type Point = number[];
type Side = ReturnType<typeof sidesOf>[number];
type Draw = ReturnType<typeof pen> & { s: ReturnType<typeof sheet> };
type Rect = [number, number, number, number];
interface ArchShape {
  half: number;
  from: number;
  spring: number;
  rise: number;
  rim: number;
  look?: string;
  tone?: number[];
}
interface Opening extends ArchShape {
  mid: number;
}
interface DormerSpec {
  half: number;
  z: number;
  high: number;
  out: number;
  run: number;
}
const DRESSED = "masonry:3",
  LOW = -4,
  FIRST = 8.2,
  EAVES = 13.2,
  THIRD = 18.6,
  RIDGE = 18.5,
  LEAD = [0.17, 0.165, 0.17];
const BASE = { half: 0.42, from: 0.9, spring: 1.9, rise: 0.55, rim: 0.2 },
  HALL = { half: 0.82, from: 3.9, spring: 5.7, rise: 1.35, rim: 0.32 },
  UPPER = { half: 0.42, from: 8.95, spring: 10.75, rise: 0.85, rim: 0.2 },
  TOP = { half: 0.46, from: 14.7, spring: 16.5, rise: 0.55, rim: 0.24 },
  DOOR = { ...HALL, from: 3.45, look: "arch:1", tone: TRIM },
  GATE = { half: 1.5, from: -0.6, spring: 3.1, rise: 2.9, rim: 0.45, look: "arch:1", tone: TRIM },
  SLIT = { half: 0.27, from: 4.3, spring: 6.4, rise: 0.6, rim: 0.08 };
const box = (u0: number, u1: number, v0: number, v1: number): Point[] => [
  [u0, v0],
  [u1, v0],
  [u1, v1],
  [u0, v1],
];
const boxOn = (e: number, [u0, u1, v0, v1]: number[]): Rect => (e < 0 ? [u0, u1, v0, v1] : [-u1, -u0, v0, v1]),
  wallOn = (e: number, a: Point, b: Point): Side =>
    sidesOf(
      e < 0
        ? [a, b]
        : [
            [-b[0], b[1]],
            [-a[0], a[1]],
          ],
    )[0];
const PAVILIONS = [
    { at: [-67.5, 2.3], seen: [0, 3] },
    { at: [-40.5, 2.3], seen: [0, 1] },
    { at: [-67.5, 27.5], seen: [2, 3] },
    { at: [-37.3, 63.5], seen: [2, 3] },
  ],
  HALF = 4.5;
const WING = [-70.8, -37.2, -0.8, 31.2],
  COURT = [-60, -49, 9, 20.5],
  CHAMBER = [-33, -11, 25, 59.3],
  INNER = [-29.6, -14.8, 28.5, 55],
  BACK = [-33, -11, 59.3, 67.5],
  SIDE = [-41, -33, 31.2, 59];

const every = <T extends ArchShape>(
  long: number,
  bays: number,
  shape: T,
  offs: number[] = [0],
  skip: (k: number) => boolean = () => false,
): (T & { mid: number })[] =>
  Array.from({ length: bays }, (_, k) =>
    skip(k) ? [] : offs.map((o) => ({ ...shape, mid: ((k + 0.5) * long) / bays + o })),
  ).flat();
const strings = (d: Draw, w: Side, list: number[][]) => {
  for (const [z0, z1, out] of list)
    d.block(w, 0, w.long, z0, z1, 0, out, DRESSED, TRIM, { sides: false, top: true, under: true });
};
const corbels = (d: Draw, w: Side, z0: number, z1: number, out: number, each: number) => {
  const n = Math.max(1, Math.round(w.long / each));
  for (let k = 0; k < n; k += 1) {
    const u = ((k + 0.5) * w.long) / n;
    d.block(w, u - 0.15, u + 0.15, z0, z1, 0, out, DRESSED, TRIM, { under: true });
  }
};
const range = (d: Draw, w: Side, low: Opening[], high: Opening[], detail: boolean) => {
  storey(d, w, [0, w.long, LOW, FIRST], low, STONE, detail);
  storey(d, w, [0, w.long, FIRST, EAVES], high, STONE, detail);
  strings(
    d,
    w,
    [
      [3.1, 3.35, 0.12],
      [8.05, 8.3, 0.12],
      [12.75, EAVES + 0.05, 0.4],
    ].slice(detail ? 0 : 2),
  );
  if (detail) corbels(d, w, 12.35, 12.75, 0.28, 0.66);
};
const dormer = (d: Draw, w: Side, u: number, { half, z, high, out, run }: DormerSpec, detail: boolean) => {
  const at = (o: number, y: number, e: number): Point => spot(w, u + o, y, e),
    slope = [half, high];
  d.face([at(-half, z, out), at(half, z, out), at(0, z + high, out)], w.n, "boards", LEAD);
  d.face(
    [at(-half * 0.5, z + 0.25, out + 0.04), at(half * 0.5, z + 0.25, out + 0.04), at(0, z + high * 0.66, out + 0.04)],
    w.n,
    "flat",
    SASH,
  );
  for (const e of [-1, 1]) {
    const n = [w.way[0] * e * slope[1], w.way[1] * e * slope[1], slope[0]],
      o = detail ? 0.18 : 0;
    d.face(
      [
        at(e * (half + o), z - o * 2, out + o),
        at(0, z + high + o, out + o),
        at(0, z + high + o, out - run),
        at(e * (half + o), z - o * 2, out - run),
      ],
      n,
      "slate",
      SLATE,
      [
        [0, 0, 9, -9],
        [0, high, 9, -9],
        [run, high, 9, -9],
        [run, 0, 9, -9],
      ],
    );
  }
};
export const hip = (
  d: Draw,
  [u0, u1, v0, v1]: number[],
  z0: number,
  z1: number,
  inU: number,
  inV: number,
  tone = SLATE,
) => {
  const low = box(u0, u1, v0, v1),
    top = box(u0 + inU, u1 - inU, v0 + inV, v1 - inV);
  sidesOf(low).forEach((w, k) => {
    const [a, b, c, e] = [low[k], low[(k + 1) % 4], top[(k + 1) % 4], top[k]],
      inward = k % 2 ? inU : inV;
    d.face(
      [
        [...a, z0],
        [...b, z0],
        [...c, z1],
        [...e, z1],
      ],
      [...w.n.map((v) => v * (z1 - z0)), inward],
      "slate",
      tone,
      [
        [0, 0, 99, -99],
        [w.long, 0, 99, -99],
        [w.long - (k % 2 ? inV : inU), z1 - z0, 99, -99],
        [k % 2 ? inV : inU, z1 - z0, 99, -99],
      ],
    );
  });
  d.lid(top, z1, "metal", LEAD);
};
const plain = (d: Draw, w: Side, z0: number, z1: number, look: string, floors: number, tone = RUBBLE) => {
  const h = z1 - z0 + 1000 * floors,
    foot = z0 > 0 ? 0 : -3;
  d.face(
    [spot(w, 0, z0 + foot, 0), spot(w, w.long, z0 + foot, 0), spot(w, w.long, z1, 0), spot(w, 0, z1, 0)],
    w.n,
    look,
    tone,
    [
      [0, foot, w.long, h],
      [w.long, foot, w.long, h],
      [w.long, z1 - z0, w.long, h],
      [0, z1 - z0, w.long, h],
    ],
  );
};
export const crest = (d: Draw, a: Point, b: Point, z: number, high: number, each: number, detail: boolean) => {
  const { s, place } = d,
    long = Math.hypot(b[0] - a[0], b[1] - a[1]),
    n = Math.max(1, Math.round(long / each)),
    at = (t: number, y: number): Point => place([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, y]),
    wide = detail ? 0.06 : 0.14;
  s.bar(at(0, z + high * 0.55), at(1, z + high * 0.55), wide, "bronze", [0, 0, 1], wide, IRON);
  if (detail)
    for (let k = 0; k <= n; k += 1)
      s.bar(at(k / n, z), at(k / n, z + high * (k % 2 ? 0.8 : 1)), 0.06, "bronze", [1, 0, 0], 0.06, IRON);
};
const pavilion = (d: Draw, [u, v]: number[], seen: number[], detail: boolean) => {
  const { s, turned, place } = d,
    ring = box(u - HALF, u + HALF, v - HALF, v + HALF),
    L = HALF * 2;
  sidesOf(ring).forEach((w, k) => {
    if (seen.includes(k)) {
      storey(
        d,
        w,
        [0, L, LOW, FIRST],
        [...every(L, 2, BASE, [0]), ...every(L, 2, HALL, [0])].map((o) => ({ ...o, mid: HALF + (o.mid - HALF) * 0.8 })),
        STONE,
        detail,
      );
      storey(
        d,
        w,
        [0, L, FIRST, 13.3],
        [-1.45, 0, 1.45].map((o) => ({ ...UPPER, mid: HALF + o })),
        STONE,
        detail,
      );
      strings(
        d,
        w,
        [
          [3.1, 3.35, 0.12],
          [8.05, 8.3, 0.12],
        ].slice(detail ? 0 : 2),
      );
    }
    storey(
      d,
      w,
      [0, L, 13.3, THIRD],
      [-1.9, 0, 1.9].flatMap((o) =>
        (detail ? [-0.36, 0.36] : [0]).map((q) => ({
          ...TOP,
          half: detail ? 0.28 : 0.55,
          rim: detail ? 0.08 : 0.24,
          mid: HALF + o + q,
        })),
      ),
      STONE,
      detail,
    );
    if (detail) {
      for (const [a, b] of [
        [0, 0.7],
        [L - 0.7, L],
      ])
        d.block(w, a, b, seen.includes(k) ? LOW : 13.3, THIRD, 0, 0.09, DRESSED, TRIM);
      corbels(d, w, 18.7, 19.4, 0.4, 0.75);
    }
  });
  if (detail) d.belt(ring, 13.15, 13.45, 0.14, DRESSED, TRIM);
  d.belt(ring, THIRD, detail ? 18.75 : 19.4, 0.12, DRESSED, TRIM);
  if (detail) d.belt(ring, 18.7, 19.4, 0.04, DRESSED, RUBBLE);
  d.belt(ring, 19.4, 20.2, 0.55, DRESSED, TRIM);
  turned(
    [u, v],
    [
      [HALF + 0.3, 20.15],
      [3.95, 20.9],
      [3.35, 22.4],
      [2.8, 24.4],
      [2.4, 26.2],
      [2.6, 26.3],
      [2.6, 26.6],
      [0.01, 26.7],
    ].filter((_, k) => detail || (k !== 1 && k !== 3 && k !== 5)),
    4,
    "slate",
    SLATE,
    false,
  );
  const top = box(u - 2.4, u + 2.4, v - 2.4, v + 2.4);
  sidesOf(top).forEach((w) => {
    crest(d, w.a, w.b, 26.6, 0.95, 0.5, detail);
    s.bar(
      place([...w.a, 26.6]),
      place([...w.a, 28.5]),
      detail ? 0.09 : 0.18,
      "bronze",
      [1, 0, 0],
      detail ? 0.09 : 0.18,
      IRON,
    );
    if (!detail) return;
    for (const [o, z, out] of [
      [-1.35, 20.9, 1.62],
      [1.35, 20.9, 1.62],
      [0, 23.2, 0.82],
    ])
      dormer(d, w, 2.4 + o, { half: 0.5, z, high: 1.3, out, run: 1.1 }, false);
  });
};
const chimney = (d: Draw, p: Point, z0: number, z1: number, detail: boolean) => {
  d.turned(
    p,
    detail
      ? [
          [0.75, z0],
          [0.75, z1 - 3.4],
          [0.88, z1 - 3.3],
          [0.88, z1 - 3.1],
          [0.55, z1 - 2.9],
        ]
      : [
          [0.7, z0],
          [0.55, z1],
        ],
    4,
    DRESSED,
    TRIM,
    false,
  );
  if (detail)
    d.turned(
      p,
      [
        [0.55, z1 - 2.9],
        [0.5, z1 - 0.8],
        [0.72, z1 - 0.6],
        [0.72, z1 - 0.25],
        [0.5, z1],
        [0.01, z1 + 0.05],
      ],
      8,
      DRESSED,
      TRIM,
      false,
    );
};
const turret = (d: Draw, [u, v]: number[], detail: boolean) => {
  d.turned(
    [u, v],
    detail
      ? [
          [2, 13],
          [2, 21.6],
          [2.25, 21.8],
          [2.25, 22.2],
          [1.9, 22.4],
          [1.75, 24.6],
          [1.2, 26.2],
          [0.5, 27.2],
          [0.62, 27.4],
          [0.05, 29.4],
        ]
      : [
          [2, 13],
          [2, 22.4],
          [1.6, 24.8],
          [0.05, 29.2],
        ],
    8,
    DRESSED,
    TRIM.map((q) => q * 0.92),
    false,
  );
  for (let k = 0; k < 8; k += 1) {
    const t = (k / 8) * Math.PI * 2,
      n = [Math.cos(t), Math.sin(t)],
      w = {
        a: [u + n[0] * 2.02, v + n[1] * 2.02],
        b: [u + n[0] * 2.02 - n[1], v + n[1] * 2.02 + n[0]],
        way: [-n[1], n[0]],
        n,
        long: 1,
      },
      q = t + Math.PI / 8;
    panel(
      d,
      w,
      pointed({ mid: 0, half: 0.42, from: 18.6, spring: 20.4, rise: 0.7 }, detail ? 2 : 1),
      [],
      0,
      "slats",
      IRON,
      ([a, z]) => [z, a, 1, 1],
    );
    if (detail && k % 2)
      d.turned(
        [u + Math.cos(q) * 2.2, v + Math.sin(q) * 2.2],
        [
          [0.24, 20],
          [0.24, 23.4],
          [0.34, 23.5],
          [0.02, 25],
        ],
        4,
        DRESSED,
        TRIM,
        false,
      );
  }
};
const flights = (d: Draw, w: Side, mid: number, high: number, foot: number, detail: boolean) => {
  const deep = 1.8,
    half = 1.3,
    steps = 12,
    run = 4,
    stone: [string, number[]] = [DRESSED, TRIM.map((v) => v * 0.9)],
    at = (u: number, z: number): Point => d.place(spot(w, mid + u, z, deep));
  d.block(w, mid - half, mid + half, LOW, high, 0, deep, ...stone, { top: true });
  d.s.bar(at(-half, high + 0.45), at(half, high + 0.45), 0.24, stone[0], [0, 0, 1], 0.9, stone[1]);
  for (const e of [-1, 1]) {
    d.s.bar(at(e * half, high + 0.45), at(e * (half + run), foot + 0.45), 0.24, stone[0], [0, 0, 1], 0.9, stone[1]);
    if (!detail) {
      d.face(
        [
          [half, high, 0],
          [half + run, foot, 0],
          [half + run, foot, deep],
          [half, high, deep],
        ].map(([u, z, o]) => spot(w, mid + e * u, z, o)),
        [w.way[0] * e * (high - foot), w.way[1] * e * (high - foot), run],
        ...stone,
      );
      d.face(
        [
          [half, LOW],
          [half + run, LOW],
          [half + run, foot],
          [half, high],
        ].map(([u, z]) => spot(w, mid + e * u, z, deep)),
        w.n,
        ...stone,
      );
      continue;
    }
    for (let k = 0; k < steps; k += 1) {
      const u = half + ((k + 0.5) * run) / steps,
        r = run / steps / 2,
        z = foot + (high - foot) * (1 - (k + 1) / (steps + 1));
      d.block(w, mid + e * u - r, mid + e * u + r, LOW, z, 0, deep, ...stone, { top: true });
    }
  }
};
const DORMER = { half: 1.05, z: 14, high: 2.9, out: -0.3, run: 2.9 },
  FRONT = [-37.2, -4.5],
  BAYS = 8,
  STAIR = { wing: 9, bay: 2 };
export const wings = (s: ReturnType<typeof sheet>, _x: number, _y: number, detail: boolean) => {
  const d = { ...pen(s, FRAME), s },
    crests: [Point, Point][] = [];
  for (const e of [-1, 1]) {
    const flip = (k: number) => (e > 0 && k % 2 ? 4 - k : k),
      place = ([u, v]: number[]): Point => [-e * u, v],
      turn = (k: number, n: number) => (e < 0 ? k : n - 1 - k);
    for (const { at, seen } of PAVILIONS) pavilion(d, place(at), seen.map(flip), detail);
    const front = wallOn(e, [-63, -0.8], [-45, -0.8]),
      west = wallOn(e, [-70.8, 23], [-70.8, 6.8]),
      north = wallOn(e, [-41, 31.2], [-63, 31.2]),
      inner = wallOn(e, [-37.2, 6.8], [-37.2, 12]),
      pair = [-0.62, 0.62];
    range(
      d,
      front,
      [...every(18, 5, BASE, [0], (k) => k === 2), ...every(18, 5, HALL, [0], (k) => k === 2), { ...DOOR, mid: 9 }],
      every(18, 5, UPPER, pair),
      detail,
    );
    const walls: [Side, number][] = [
      [west, 5],
      [north, 6],
      [inner, 1],
    ];
    for (const [w, bays] of walls)
      range(
        d,
        w,
        [...every(w.long, bays, BASE), ...every(w.long, bays, HALL)],
        every(w.long, bays, UPPER, pair),
        detail,
      );
    d.plate(wallOn(e, [-33, 31.2], [-41, 31.2]), 0, 8, LOW, EAVES, 0, "masonry:0", RUBBLE);
    flights(d, front, STAIR.wing, 3.4, e < 0 ? -1.2 : -0.4, detail);
    for (const u of [2.25, 6.75, 11.25, 15.75]) dormer(d, front, u, DORMER, detail);
    for (const u of [3, 8.1, 13.2]) {
      dormer(d, west, u, DORMER, detail);
      dormer(d, north, u + 2.5, DORMER, false);
    }
    const main = wallOn(e, [FRONT[0], 12], [FRONT[1], 12]),
      each = main.long / BAYS,
      special = [STAIR.bay, 6, 7].map((k) => turn(k, BAYS)),
      mid = (k: number) => (turn(k, BAYS) + 0.5) * each,
      normal = (k: number) => special.includes(k);
    range(
      d,
      main,
      [
        ...every(main.long, BAYS, BASE, [0], normal),
        ...every(main.long, BAYS, HALL, [0], normal),
        { ...DOOR, mid: mid(STAIR.bay) },
        { ...GATE, mid: mid(7) },
        ...[-1.05, -0.35, 0.35, 1.05].map((o) => ({ ...SLIT, mid: mid(6) + o })),
      ],
      [
        ...every(main.long, BAYS, UPPER, pair, (k) => k === special[1] || k === special[2]),
        ...[-1.05, -0.35, 0.35, 1.05].map((o) => ({ ...UPPER, half: 0.27, rim: 0.08, mid: mid(6) + o })),
        ...[-1.25, 0, 1.25].map((o) => ({ ...UPPER, mid: mid(7) + o })),
      ],
      detail,
    );
    flights(d, main, mid(STAIR.bay), 3.4, 0, detail);
    for (let k = 0; k < BAYS - 1; k += 1) dormer(d, main, (k + 1) * each, DORMER, detail);
    const [u0, u1, v0, v1] = boxOn(e, WING),
      [a0, a1, b0, b1] = boxOn(e, COURT),
      low = [u0 - 0.35, u1 + 0.35, v0 - 0.35, v1 + 0.35],
      top = box(low[0] + 4.1, low[1] - 4.1, low[2] + 4.1, low[3] - 4.1),
      yard = box(a0, a1, b0, b1),
      hole = box(a0 - 2.4, a1 + 2.4, b0 - 2.4, b1 + 2.4),
      z = RIDGE - 0.12;
    sidesOf(box(low[0], low[1], low[2], low[3])).forEach((w, k) => {
      const c = top[(k + 1) % 4],
        g = top[k];
      d.face(
        [
          [...w.a, EAVES],
          [...w.b, EAVES],
          [...c, z],
          [...g, z],
        ],
        [...w.n.map((v) => v * (z - EAVES)), 4.1],
        "slate",
        SLATE,
        [
          [0, 0, 99, -99],
          [w.long, 0, 99, -99],
          [w.long - 4.1, 5.2, 99, -99],
          [4.1, 5.2, 99, -99],
        ],
      );
    });
    top.forEach((p, k) => {
      const q = top[(k + 1) % 4],
        [g, h] = [hole[k], hole[(k + 1) % 4]];
      d.face(
        [
          [...p, z],
          [...q, z],
          [...h, z],
          [...g, z],
        ],
        [0, 0, 1],
        "metal",
        LEAD,
        [p, q, h, g].map(([u, v]) => [u, v, 99, -99]),
      );
    });
    sidesOf(yard).forEach((w, k) => {
      const back = { ...w, n: w.n.map((v) => -v) },
        [g, h] = [hole[k], hole[(k + 1) % 4]];
      d.face(
        [
          [...w.a, EAVES],
          [...w.b, EAVES],
          [...h, z],
          [...g, z],
        ],
        [...back.n.map((v) => v * 5), 2.4],
        "slate",
        SLATE,
        [
          [0, 0, 99, -99],
          [w.long, 0, 99, -99],
          [w.long + 2.4, 5.5, 99, -99],
          [-2.4, 5.5, 99, -99],
        ],
      );
      plain(d, back, 0, EAVES, "rows:0", 3);
    });
    crests.push([
      [low[0] + 9, low[2] + 4.1],
      [low[1] - 9, low[2] + 4.1],
    ]);
    const chamber = boxOn(e, CHAMBER),
      hall = boxOn(e, INNER),
      behind = boxOn(e, BACK),
      side = boxOn(e, SIDE);
    for (const w of sidesOf(box(...chamber))) plain(d, w, 0, EAVES, "arches:0", 2);
    hip(d, [chamber[0] - 0.3, chamber[1] + 0.3, chamber[2], chamber[3] + 0.3], EAVES, 15.6, 3.6, 3.6);
    for (const w of sidesOf(box(...hall))) plain(d, w, 15.2, 19, "arches:0", 1);
    d.belt(box(...hall), 18.9, 19.3, 0.35, DRESSED, TRIM);
    hip(d, [hall[0] - 0.3, hall[1] + 0.3, hall[2] - 0.3, hall[3] + 0.3], 19.3, 22.4, 4.6, 4.6);
    for (const w of sidesOf(box(...behind))) plain(d, w, 0, 8, "arches:0", 2);
    hip(d, [behind[0] - 0.3, behind[1] + 0.3, behind[2], behind[3] + 0.3], 8, 11.4, 3, 3);
    for (const w of sidesOf(box(...side))) plain(d, w, 0, 7, "arches:0", 2);
    hip(d, [side[0] - 0.3, side[1] + 0.3, side[2], side[3]], 7, 10.4, 3.4, 0.4);
    for (const [u, v] of [
      [-30.2, 29],
      [-14.2, 29],
      [-30.2, 54],
      [-14.2, 54],
    ])
      turret(d, place([u, v]), detail);
    const stacks: [Point, number][] = [
      [[-54, 4], 23.4],
      [[-50.5, 26.5], 23.2],
      [[-66.6, 15], 23.2],
      [[-35, 17.5], 24.2],
      [[-22, 18.5], 23.2],
      [[-9, 20], 22.6],
    ];
    for (const [p, h] of stacks) chimney(d, place(p), 16.5, h, detail);
  }
  hip(d, [-41, 41, 11.65, 25.35], EAVES, RIDGE, 0.01, 4.6);
  crests.push(
    [
      [-36, 16.25],
      [-5, 16.25],
    ],
    [
      [5, 16.25],
      [36, 16.25],
    ],
  );
  for (const [a, b] of crests) crest(d, a, b, RIDGE - 0.1, 0.8, 0.9, detail);
  const link = box(-4.5, 4.5, 9, 12.2),
    middle = box(-11, 11, 48, 64.5),
    passage = box(-5, 5, 64.5, 75.5),
    aisles: Rect[] = [
      [-9, -5, 64.5, 74],
      [5, 9, 64.5, 74],
    ];
  for (const w of sidesOf(link)) d.plate(w, 0, w.long, LOW, EAVES, 0, "masonry:0", RUBBLE);
  hip(d, [-4.6, 4.6, 9, 17], EAVES, 16.6, 4, 0.01);
  plain(d, wallOn(-1, [11, 25], [-11, 25]), 0, EAVES, "arches:0", 3);
  for (const w of sidesOf(middle)) plain(d, w, 0, 8, "arches:0", 2);
  hip(d, [-11, 11, 47.7, 64.5], 8, 11.5, 3, 3);
  for (const w of sidesOf(passage)) plain(d, w, 0, 9.5, "arches:0", 2);
  hip(d, [-5.3, 5.3, 63, 75.5], 9.5, 14, 4.6, 0.01);
  for (const a of aisles) {
    for (const w of sidesOf(box(...a))) plain(d, w, 0, 5, "arches:0", 1);
    hip(d, a, 5, 7.6, 1.9, 0.6);
  }
  const shaft = [0, 46.5];
  d.turned(
    shaft,
    [
      [2.5, LOW],
      [2.5, 12],
      [2.25, 12.6],
      [2.25, 28.4],
      [2.5, 28.6],
      [2.5, 29],
      [2.2, 29.3],
      [1.35, 33.6],
      [1.5, 33.8],
      [1.5, 34.2],
      [0.01, 34.4],
    ].filter((_, k) => detail || ![1, 5, 8].includes(k)),
    4,
    DRESSED,
    TRIM.map((v) => v * 0.94),
    false,
  );
  for (const w of sidesOf(box(-2.25, 2.25, 44.25, 48.75)))
    for (const o of [-0.75, 0.75])
      panel(
        d,
        w,
        pointed({ mid: 2.25 + o, half: 0.42, from: 22.5, spring: 26.2, rise: 0.8 }, detail ? 3 : 1),
        [],
        0.03,
        "slats",
        IRON,
        ([u, z]) => [z, u, 1, 1],
      );
};
const piece = ([u0, u1, v0, v1]: number[]): Point[] => box(u0, u1, v0, v1).map((p) => FRAME.place(p).slice(0, 2));
export const WINGS_WALLS = [
  ...[-1, 1].flatMap((e) =>
    [
      ...PAVILIONS.map(({ at: [u, v] }) => [u - HALF, u + HALF, v - HALF, v + HALF]),
      WING,
      CHAMBER,
      BACK,
      SIDE,
      [-59.3, -48.7, -2.6, -0.8],
      [FRONT[0] + 2.5 * 4.0875 - 5.3, FRONT[0] + 2.5 * 4.0875 + 5.3, 10.2, 12],
    ].map((b) => piece(boxOn(e, b))),
  ),
  ...[
    [-38, 38, 12, 25],
    [-4.5, 4.5, 9, 12.2],
    [-11, 11, 48, 64.5],
    [-9, 9, 64.5, 75.5],
    [-2.5, 2.5, 44, 49],
  ].map(piece),
];
