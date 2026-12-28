import { penOf } from "./bands.ts";
import type { Pen, Point } from "./classic.ts";
import { letters } from "./extras.ts";
import type { sheet } from "./sheet.ts";
import place from "./railway.json" with { type: "json" };
import { word } from "./word.ts";

const {
    middle: [mx, my],
    turn,
    roof,
    hall,
    wings,
    pillars,
    doors,
    canopies,
    train,
  } = place,
  a = (turn * Math.PI) / 180,
  C = Math.cos(a),
  S = Math.sin(a);
const BLACK = [0.03, 0.033, 0.037],
  RAW = [0.4, 0.38, 0.335],
  PANEL = [0.47, 0.4, 0.3],
  ROOF = [0.2, 0.2, 0.195],
  WHITE = [0.82, 0.82, 0.8],
  SILVER = [0.5, 0.52, 0.53],
  STRIPE = [0.62, 0.42, 0.05],
  DARK = [0.02, 0.026, 0.03],
  BAND = [2.75, 3.95];
const onGround = ([e, n]: Point): Point => [mx + C * e - S * n, my + S * e + C * n];
const p = (e: number, n: number, z: number): Point => [...onGround([e, n]), z],
  way = (e: number, n: number): Point => [C * e - S * n, S * e + C * n, 0],
  EAST = way(1, 0),
  NORTH = way(0, 1),
  UP = [0, 0, 1],
  range = (n: number) => Array.from({ length: n }, (_, k) => k);
const block = (
  d: Pen,
  [e0, e1]: number[],
  [n0, n1]: number[],
  [z0, z1]: number[],
  look: string | number,
  tone: number[] | undefined,
  top: [string | number, number[] | undefined] = [look, tone],
  under: [string | number, number[] | undefined] | null = null,
) => {
  const w = e1 - e0,
    l = n1 - n0,
    h = z1 - z0,
    side = (q: Point[], n: Point, long: number) =>
      d.face(q, n, look, tone, [
        [0, z0, long, z1],
        [long, z0, long, z1],
        [long, z1, long, z1],
        [0, z1, long, z1],
      ]);
  side([p(e0, n0, z0), p(e1, n0, z0), p(e1, n0, z1), p(e0, n0, z1)], way(0, -1), w);
  side([p(e1, n1, z0), p(e0, n1, z0), p(e0, n1, z1), p(e1, n1, z1)], NORTH, w);
  side([p(e1, n0, z0), p(e1, n1, z0), p(e1, n1, z1), p(e1, n0, z1)], EAST, l);
  side([p(e0, n1, z0), p(e0, n0, z0), p(e0, n0, z1), p(e0, n1, z1)], way(-1, 0), l);
  const flat = [
    [0, 0, w, l],
    [w, 0, w, l],
    [w, l, w, l],
    [0, l, w, l],
  ];
  d.face([p(e0, n0, z1), p(e1, n0, z1), p(e1, n1, z1), p(e0, n1, z1)], UP, ...top, flat);
  if (under && h) d.face([p(e0, n1, z0), p(e1, n1, z0), p(e1, n0, z0), p(e0, n0, z0)], [0, 0, -1], ...under, flat);
};
const truss = (s: ReturnType<typeof sheet>, [e0, n0]: Point, [e1, n1]: Point, many: number, thick: number) => {
  const at = (k: number, z: number): Point => p(e0 + ((e1 - e0) * k) / many, n0 + ((n1 - n0) * k) / many, z),
    top = roof.deck - 0.15,
    low = roof.low + thick / 2,
    bar = (u: Point, v: Point, w: number) => s.bar(u, v, w, "plaster", UP, w, BLACK);
  bar(at(0, low), at(many, low), thick);
  bar(at(0, top), at(many, top), thick * 0.8);
  for (const k of range(many + 1)) bar(at(k, low), at(k, top), thick * 0.55);
  for (const k of range(many)) bar(at(k, k % 2 ? top : low), at(k + 1, k % 2 ? low : top), thick * 0.55);
};
const canopy = (
  s: ReturnType<typeof sheet>,
  d: Pen,
  { from, to, at, wide, high }: { from: number; to: number; at: number; wide: number; high: number },
  fine: boolean,
) => {
  block(
    d,
    [from, to],
    [at - wide / 2, at + wide / 2],
    [high - 0.55, high],
    "plaster",
    BLACK,
    ["flat", ROOF],
    ["plaster", BLACK],
  );
  block(d, [from, to], [at - 1.7, at + 1.7], [-0.9, -0.12], "concrete", RAW);
  const many = Math.round((to - from) / 9.2);
  for (const k of range(many + 1)) {
    if (!fine && k % 2) continue;
    const e = from + 0.6 + ((to - from - 1.2) * k) / many;
    s.bar(p(e, at, -0.12), p(e, at, high - 0.5), 0.34, "plaster", EAST, 0.34, BLACK);
    if (fine) {
      s.bar(p(e, at, -0.12), p(e, at, 0.75), 0.7, "concrete", EAST, 0.7, RAW);
      s.bar(
        p(e, at - wide / 2 + 0.2, high - 0.75),
        p(e, at + wide / 2 - 0.2, high - 0.75),
        0.2,
        "plaster",
        UP,
        0.4,
        BLACK,
      );
    }
  }
};
const cars = (s: ReturnType<typeof sheet>, d: Pen, fine: boolean) => {
  const { at, from, cars: many, long, gap } = train,
    half = 1.52;
  for (const k of range(many + 1)) {
    const e0 = from + k * (long + gap),
      e1 = e0 + (k === many ? 20 : long),
      engine = k === many,
      high = engine ? 4.35 : 3.95;
    block(d, [e0, e1], [at - half, at + half], [0.55, high - 0.45], "plaster", SILVER);
    for (const [n0, n1, m] of [
      [-half, -half + 0.5, -1],
      [half - 0.5, half, 1],
    ]) {
      const low = m < 0 ? n0 : n1,
        over = m < 0 ? n1 : n0,
        q = [
          p(e0, at + low, high - 0.45),
          p(e1, at + low, high - 0.45),
          p(e1, at + over, high),
          p(e0, at + over, high),
        ];
      d.face(
        m < 0 ? q : q.reverse(),
        way(0, m * 0.67).map((v, i) => (i === 2 ? 0.74 : v)),
        "plaster",
        SILVER,
      );
    }
    d.face(
      [
        p(e0, at - half + 0.5, high),
        p(e1, at - half + 0.5, high),
        p(e1, at + half - 0.5, high),
        p(e0, at + half - 0.5, high),
      ],
      UP,
      "plaster",
      SILVER.map((v) => v * 0.8),
    );
    for (const [e, m] of [
      [e0, -1],
      [e1, 1],
    ]) {
      const q = [
        [-half, high - 0.45],
        [half, high - 0.45],
        [half - 0.5, high],
        [0.5 - half, high],
      ].map(([n, z]) => p(e, at + n, z));
      d.face(m > 0 ? q : q.reverse(), way(m, 0), "plaster", SILVER);
    }
    block(d, [e0 + 1.5, e1 - 1.5], [at - 1.2, at + 1.2], [-0.35, 0.55], "plaster", DARK);
    for (const m of [-1, 1]) {
      const n = at + m * (half + 0.012),
        strip = (x0: number, x1: number, z0: number, z1: number, look: string | number, tone: number[] | undefined) => {
          const q = [p(x0, n, z0), p(x1, n, z0), p(x1, n, z1), p(x0, n, z1)];
          d.face(m < 0 ? q : q.reverse(), way(0, m), look, tone);
        };
      strip(e0, e1, 1.0, 1.28, "plaster", STRIPE);
      if (engine) {
        strip(e1 - 3.4, e1 - 1.9, 2.3, 3.2, "plaster", DARK);
        continue;
      }
      strip(e0 + 2.6, e1 - 2.6, 1.75, 2.75, "plaster", DARK);
      if (fine) {
        for (const j of range(12))
          strip(
            e0 + 2.6 + ((long - 5.2) * (j + 1)) / 13 - 0.07,
            e0 + 2.6 + ((long - 5.2) * (j + 1)) / 13 + 0.07,
            1.75,
            2.75,
            "plaster",
            SILVER,
          );
        for (const e of [e0 + 1.1, e1 - 1.1])
          strip(
            e - 0.45,
            e + 0.45,
            0.7,
            2.9,
            "plaster",
            SILVER.map((v) => v * 0.72),
          );
      }
    }
    if (engine)
      d.face(
        [
          p(e1 + 0.012, at - 1.1, 2.4),
          p(e1 + 0.012, at + 1.1, 2.4),
          p(e1 + 0.012, at + 0.95, 3.5),
          p(e1 + 0.012, at - 0.95, 3.5),
        ],
        EAST,
        "plaster",
        DARK,
      );
  }
};
export const railway = (s: ReturnType<typeof sheet>, _x: number, _y: number, fine: boolean) => {
  const d = penOf(s),
    { half, north, south, deck, top } = roof;
  block(d, [-half, half], [south, north], [deck, top], "plaster", BLACK, ["flat", ROOF], ["plaster", PANEL]);
  for (const m of [-1, 1])
    block(
      d,
      m < 0 ? [-wings.to, -wings.from] : [wings.from, wings.to],
      [wings.south, wings.north],
      [-0.6, wings.high],
      "concrete",
      RAW,
      ["flat", ROOF],
    );
  const glazed = (e0: number, n0: number, e1: number, n1: number, z0: number, z1: number) => {
    const long = Math.hypot(e1 - e0, n1 - n0),
      n = way((n1 - n0) / long, (e0 - e1) / long);
    d.face([p(e0, n0, z0), p(e1, n1, z0), p(e1, n1, z1), p(e0, n0, z1)], n, "curtain:7", undefined, [
      [0, 0, long, z1 - z0],
      [long, 0, long, z1 - z0],
      [long, z1 - z0, long, z1 - z0],
      [0, z1 - z0, long, z1 - z0],
    ]);
  };
  const fronts = [
    [hall.half, hall.north, -hall.half, hall.north],
    [-hall.half, hall.south, hall.half, hall.south],
  ];
  for (const [e0, n0, e1, n1] of [
    ...fronts,
    [hall.half, hall.south, hall.half, hall.north],
    [-hall.half, hall.north, -hall.half, hall.south],
  ])
    glazed(e0, n0, e1, n1, e0 === e1 ? wings.high : BAND[1], deck);
  for (const [e0, n, e1] of fronts) {
    glazed(e0, n, e1, n, -0.4, BAND[0]);
    const m = Math.sign(e1 - e0),
      out = m < 0 ? 1 : -1;
    block(
      d,
      [-half, half],
      out > 0 ? [n, n + 0.16] : [n - 0.16, n],
      BAND,
      "plaster",
      BLACK,
      ["plaster", BLACK],
      ["plaster", BLACK],
    );
    for (const k of range(fine ? 21 : 6)) {
      const e = -half + (2 * half * k) / (fine ? 20 : 5);
      s.bar(p(e, n + out * 0.06, BAND[1]), p(e, n + out * 0.06, deck), 0.12, "plaster", EAST, 0.12, BLACK);
    }
    const names: [string, number][] = [
      ["OTTAWA STATION", 11.5],
      ["GARE D'OTTAWA", -11.5],
    ];
    for (const [text, e] of names) {
      const [x, y] = onGround([out * e, n + out * 0.16]);
      letters(
        s,
        { at: [x, y], face: turn + out * 90, from: BAND[0] + 0.32, tone: WHITE, look: "plaster", out: 0.04 },
        word(text, 0.62),
        false,
      );
    }
  }
  for (const [e, n] of pillars) {
    const ring = (w: number, z: number): Point[] =>
        [
          [-w, -w],
          [w, -w],
          [w, w],
          [-w, w],
        ].map(([x, y]) => p(e + x, n + y, z)),
      foot = ring(1.25, -0.6),
      neck = ring(0.8, 4.1);
    for (const k of range(4)) {
      const j = (k + 1) % 4,
        out = [way(0, -1), EAST, NORTH, way(-1, 0)][k];
      d.face([foot[k], foot[j], neck[j], neck[k]], out, "concrete", RAW);
    }
    d.face(neck, UP, "concrete", RAW);
    for (const [x, y] of [
      [-7, 0],
      [7, 0],
      [0, -7],
      [0, 7],
    ])
      s.bar(p(e, n, 4), p(e + x, n + y, roof.low + 0.3), 0.42, "plaster", UP, 0.5, BLACK);
  }
  const outside = [
    [hall.north, north],
    [south, hall.south],
  ];
  for (const [n0, n1] of outside) {
    const cross = fine ? 5 : 3,
      along = fine ? [-24.7, -14, 0, 14, 24.7] : [-24.7, 24.7];
    for (const k of range(cross))
      truss(
        s,
        [-24.7, n0 + 0.3 + ((n1 - n0 - 0.6) * k) / (cross - 1)],
        [24.7, n0 + 0.3 + ((n1 - n0 - 0.6) * k) / (cross - 1)],
        14,
        0.34,
      );
    for (const e of along) truss(s, [e, n0 + 0.3], [e, n1 - 0.3], 8, 0.34);
  }
  for (const row of canopies) canopy(s, d, row, fine);
  cars(s, d, fine);
};
export const RAILWAY_WALLS = (() => {
  const { from, to, north, south } = wings,
    { half: h, deep } = doors,
    notch = (e: number, n: number, m: number): Point[] => [
      [e + m * h, n],
      [e + m * h, n - m * deep],
      [e - m * h, n - m * deep],
      [e - m * h, n],
    ];
  const front = [...doors.north].sort((x, y) => y - x).flatMap((e) => notch(e, hall.north, 1)),
    back = [...doors.south].sort((x, y) => x - y).flatMap((e) => notch(e, hall.south, -1));
  return [
    [
      [to, south],
      [to, north],
      [from, north],
      [hall.half, hall.north],
      ...front,
      [-hall.half, hall.north],
      [-from, north],
      [-to, north],
      [-to, south],
      [-hall.half, hall.south],
      ...back,
      [hall.half, hall.south],
    ],
    ...pillars.map(([e, n]) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([x, y]) => [e + x, n + y]),
    ),
  ].map((ring) => ring.map((q) => onGround(q).map((v) => +v.toFixed(2))));
})();
