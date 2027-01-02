import { frameOf, pen, sidesOf } from "./classical-parts.ts";
import { mason } from "./county-courthouse.ts";
import type { sheet } from "./mesh-sheet.ts";
import { pierced, spot } from "./walls.ts";
import { hip } from "./wings.ts";

type Point = number[];
type Sheet = ReturnType<typeof sheet>;
type Pen = ReturnType<typeof pen>;
type Side = ReturnType<typeof sidesOf>[number];
interface Draw extends Pen {
  s: Sheet;
}
interface Wing {
  at: [number, number, number, number];
  rows: number;
  eaves: number;
  top: number;
  door?: number;
  seen: number[];
  tower?: [number, number, number, number];
}
const FRAME = frameOf(210.1, [821.5, 482.1]),
  FLOOR = 69.75,
  DOOR = 1.2,
  PITCH = 3.7;
const STONE = [0.43, 0.415, 0.375],
  RUBBLE = [0.375, 0.36, 0.32],
  PALE = [0.54, 0.52, 0.465],
  SLATE = [0.12, 0.12, 0.135],
  WHITE = [0.62, 0.6, 0.54],
  SASH = [0.1, 0.1, 0.1],
  OAK = [0.16, 0.085, 0.045],
  TIN = [0.3, 0.315, 0.32],
  BOARD = [0.36, 0.29, 0.21];
const box = (u0: number, u1: number, v0: number, v1: number): Point[] => [
  [u0, v0],
  [u1, v0],
  [u1, v1],
  [u0, v1],
];
const ROWS: [number, number][] = [
    [1.95, 4.05],
    [5.55, 7.6],
    [9.05, 10.95],
    [12.75, 14.6],
  ],
  WINGS: [Wing, Wing, Wing, Wing, Wing] = [
    {
      at: [43.8, 56, 0, 45.7],
      rows: 3,
      eaves: 12,
      top: 15.5,
      door: 2.7,
      seen: [0, 1, 2, 3],
      tower: [49.9, 17, 1.7, 8],
    },
    { at: [-7.6, 7.6, -0.6, 51.8], rows: 4, eaves: 15.6, top: 19, door: 9.4, seen: [0, 1, 2, 3], tower: [0, 6, 1, 6] },
    {
      at: [-56, -43.8, 0, 40],
      rows: 3,
      eaves: 12,
      top: 15.5,
      door: 9.5,
      seen: [0, 1, 2, 3],
      tower: [-49.9, 12, 1.6, 4],
    },
    { at: [7.6, 43.8, 2.4, 14.6], rows: 3, eaves: 11.4, top: 14.2, seen: [0, 2] },
    { at: [-43.8, -7.6, 2.4, 14.6], rows: 3, eaves: 11.4, top: 14.2, seen: [0, 2] },
  ];
const onMap = (p: Point): Point =>
  FRAME.place(p)
    .slice(0, 2)
    .map((v) => +v.toFixed(2));
export const COLLEGE = onMap([0, 22]),
  COLLEGE_WALLS = WINGS.map(({ at }) => box(...at).map(onMap));
const STREET = -6.2,
  GATES = [
    WINGS[0].at[0] + (WINGS[0].door ?? 0),
    WINGS[1].at[0] + (WINGS[1].door ?? 0),
    WINGS[2].at[0] + (WINGS[2].door ?? 0),
  ].sort((a, b) => a - b),
  FENCE: Point[] = [
    [-56, GATES[0] - 2],
    [GATES[0] + 2, GATES[1] - 2],
    [GATES[1] + 2, GATES[2] - 2],
    [GATES[2] + 2, 56],
  ];
export const COLLEGE_EDGES = FENCE.flatMap(([a, b]) => [
  ...onMap([a, STREET]),
  ...onMap([b, STREET]),
  0.01,
  1.4,
  FLOOR - 0.2,
  -1,
]);

const dormer = (d: Draw, w: Side, u: number, z: number, detail: boolean) => {
  const at = (p: number, q: number, e: number): Point => spot(w)(p, e, q),
    n = [w.way[0], w.way[1]];
  d.block(w, u - 0.72, u + 0.72, z, z + 1.95, -1.5, -0.12, "boards", WHITE);
  d.plate(w, u - 0.48, u + 0.48, z + 0.22, z + 1.72, -0.09, "pane:1", SASH, true);
  for (const e of [-1, 1])
    d.face(
      [
        at(u + e * 0.95, z + 1.88, 0.05),
        at(u, z + 2.55, 0.05),
        at(u, z + 2.55, -1.9),
        at(u + e * 0.95, z + 1.88, -1.7),
      ],
      [n[0] * e * 0.67, n[1] * e * 0.67, 0.95],
      "metal",
      TIN,
    );
  if (!detail) return;
  d.face([at(u - 0.95, z + 1.88, 0.02), at(u + 0.95, z + 1.88, 0.02), at(u, z + 2.55, 0.02)], w.n, "boards", WHITE);
  d.plate(w, u - 0.03, u + 0.03, z + 0.22, z + 1.72, -0.06, "plaster", WHITE);
  d.plate(w, u - 0.48, u + 0.48, z + 0.95, z + 1.01, -0.06, "plaster", WHITE);
};
export const cupola = (
  d: Draw,
  [u, v, r, sides]: [number, number, number, number],
  z: number,
  detail: boolean,
  [wood, cap]: [number[], number[]] = [WHITE, TIN],
) => {
  const up = r * 1.9,
    round = detail ? sides : Math.min(sides, 6),
    turn = (sides === 4 ? 45 : 22.5) * (Math.PI / 180),
    p = (k: number, q: number): Point =>
      d.place([
        u + Math.cos((k / sides) * Math.PI * 2 + turn) * r * 0.86,
        v + Math.sin((k / sides) * Math.PI * 2 + turn) * r * 0.86,
        q,
      ]);
  d.turned(
    [u, v],
    [
      [r * 1.15, z - 0.4],
      [r * 1.15, z + 0.9],
      [r * 1.3, z + 1.0],
      [r * 1.3, z + 1.15],
      [0.05, z + 1.2],
    ],
    round,
    "boards",
    wood,
    false,
  );
  for (let k = 0; k < sides; k += 1) d.s.bar(p(k, z + 1.1), p(k, z + 1.1 + up), 0.24, "plaster", [1, 0, 0], 0.24, wood);
  d.turned(
    [u, v],
    [
      [r * 0.8, z + 1.0 + up * 0.8],
      [r, z + 1.0 + up * 0.8],
      [r, z + 1.1 + up],
      [r * 1.35, z + 1.2 + up],
      [r * 1.35, z + 1.4 + up],
    ],
    round,
    "boards",
    wood,
    false,
  );
  d.turned(
    [u, v],
    [
      [r * 1.3, 0],
      [r * 1.12, 0.3],
      [r, 0.75],
      [r * 0.72, 1.3],
      [r * 0.32, 1.7],
      [0.12, 1.95],
      [0.12, 2.3],
      [0.22, 2.45],
      [0.02, 2.65],
    ]
      .filter((_, k) => detail || k % 2 === 0)
      .map(([a, q]) => [a, z + 1.4 + up + q * r * 0.72]),
    detail ? 16 : 6,
    "metal",
    cap,
  );
  d.s.bar(
    d.place([u, v, z + 1.4 + up + 1.8 * r]),
    d.place([u, v, z + 1.4 + up + 1.8 * r + 3.2]),
    0.07,
    "plaster",
    [1, 0, 0],
    0.07,
    wood,
  );
};
const porch = (d: Draw, w: Side, mid: number, detail: boolean) => {
  const half = 1.5,
    deep = 2.1,
    n = 7,
    tread = 0.29,
    at = (u: number, e: number, z: number): Point => d.place(spot(w)(u, e, z)),
    beam = 3.95;
  d.block(w, mid - half, mid + half, -1, DOOR, 0, deep, "masonry:0", RUBBLE, { top: true });
  for (const e of [-1, 1]) {
    const run = (k: number) => mid + e * (half + k * tread);
    for (let k = 0; k < n; k += 1) {
      const [a, b] = [run(k), run(k + 1)].sort((p, q) => p - q);
      d.block(w, a, b, -1, DOOR - (k + 1) * (DOOR / (n + 1)), 0.1, deep - 0.1, "boards", BOARD, { top: true });
    }
    const p = spot(w),
      out = [
        [run(0), DOOR + 0.9],
        [run(n), 1.0],
        [run(n), -1],
        [run(0), -1],
      ];
    for (const [q, m] of [
      [deep, 1],
      [deep - 0.09, -1],
    ])
      d.face(
        out.map(([u, z]) => p(u, q, z)),
        w.n.map((v: number) => v * m),
        "boards",
        WHITE,
        out.map(([u, z]) => [u, z, 9, 1]),
      );
    d.s.bar(
      at(run(0), deep - 0.045, DOOR + 0.93),
      at(run(n), deep - 0.045, 1.03),
      0.15,
      "plaster",
      [0, 0, 1],
      0.08,
      WHITE,
    );
    for (const q of [deep - 0.12, 0.2])
      d.s.bar(
        at(mid + e * (half - 0.12), q, DOOR),
        at(mid + e * (half - 0.12), q, beam),
        0.2,
        "plaster",
        [...d.way(w.n).slice(0, 2), 0],
        0.2,
        WHITE,
      );
  }
  d.block(w, mid - half, mid + half, DOOR, DOOR + 0.9, deep - 0.12, deep - 0.03, "boards", WHITE, { top: true });
  d.plate(
    { ...w, n: w.n.map((v: number) => -v) },
    mid - half,
    mid + half,
    DOOR,
    DOOR + 0.9,
    -(deep - 0.12),
    "boards",
    WHITE,
  );
  d.block(w, mid - half - 0.1, mid + half + 0.1, beam, beam + 0.35, 0, deep + 0.05, "boards", WHITE, { under: true });
  const p = spot(w),
    peak = beam + 1.3,
    wide = half + 0.35;
  for (const q of detail ? [deep + 0.05] : [])
    d.face(
      [p(mid - half, q, beam + 0.35), p(mid + half, q, beam + 0.35), p(mid, q, peak - 0.05)],
      w.n,
      "boards",
      WHITE,
    );
  for (const e of [-1, 1])
    d.face(
      [
        p(mid + e * wide, deep + 0.3, beam + 0.3),
        p(mid, deep + 0.3, peak),
        p(mid, 0, peak),
        p(mid + e * wide, 0, beam + 0.3),
      ],
      [w.way[0] * e * 1, w.way[1] * e, 1.8],
      "metal",
      TIN,
    );
};
const stack = (d: Draw, u: number, v: number, z0: number, z1: number) => {
  const p = (z: number): Point => d.place([u, v, z]),
    way = [...FRAME.way([1, 0]).slice(0, 2), 0];
  d.s.bar(p(z0), p(z1), 0.9, "masonry:0", way, 1.6, STONE);
  d.s.bar(p(z1 - 0.25), p(z1 + 0.2), 1.15, "masonry:3", way, 1.85, PALE);
};

export const college = (s: Sheet, _x: number, _y: number, detail: boolean) => {
  const base = pen(s, FRAME),
    d: Draw = Object.assign(
      pen(s, {
        ...FRAME,
        place: (p: Point): Point => {
          const q = FRAME.place(p);
          return [q[0], q[1], q[2] + FLOOR];
        },
      }),
      {
        s,
        turned: (p: Point, list: Point[], ...more: [number, string, number[]?, boolean?]) =>
          base.turned(
            p,
            list.map(([r, z]) => [r, z + FLOOR]),
            ...more,
          ),
      },
    );
  const { quoin } = mason(s, detail, d);
  for (const { at, rows, eaves, top, door, seen, tower } of WINGS) {
    const ring = box(...at),
      sides = sidesOf(ring);
    sides.forEach((w, k) => {
      if (!seen.includes(k)) return;
      const n = Math.max(3, Math.round(w.long / PITCH)),
        mids = Array.from({ length: n }, (_, q) => ((q + 0.5) * w.long) / n),
        front = k === 0,
        look = front ? "masonry:3" : "masonry:0",
        tone = front ? STONE : RUBBLE,
        way = front && door ? mids.reduce((a, b) => (Math.abs(b - door) < Math.abs(a - door) ? b : a)) : null;
      const holes = [
        ...mids
          .filter((u) => u !== way)
          .map((u) => ({ u0: u - 0.5, u1: u + 0.5, z0: 0.3, z1: 0.95, grid: [2, 1], tone: SASH, sash: WHITE })),
        ...ROWS.slice(0, rows).flatMap(([z0, z1], r) =>
          mids
            .filter((u) => r || u !== way)
            .map((u) => ({ u0: u - 0.56, u1: u + 0.56, z0, z1, grid: [2, 3], tone: SASH, sash: WHITE })),
        ),
        ...(way === null ? [] : [{ u0: way - 0.62, u1: way + 0.62, z0: DOOR, z1: 3.55, look: "arch:1", tone: OAK }]),
      ];
      pierced(
        d,
        w,
        {
          from: -2,
          to: eaves,
          skins: [
            [1.05, "masonry:0", RUBBLE, 0.1],
            [99, look, tone],
          ],
          holes,
        },
        detail,
      );
      if (detail)
        for (const h of holes)
          if (h.z0 > 1) {
            d.block(w, h.u0 - 0.2, h.u1 + 0.2, h.z1, h.z1 + 0.32, 0, 0.05, "masonry:3", PALE, { under: true });
            if (h.z0 > 1.5)
              d.block(w, h.u0 - 0.14, h.u1 + 0.14, h.z0 - 0.16, h.z0, 0, 0.12, "masonry:3", PALE, { top: true });
          }
      for (const u of mids) dormer(d, w, u, eaves + 0.3, detail);
      if (seen.length === 4) d.block(w, -0.1, 0, -2, 1.05, 0, 0.1, "masonry:0", RUBBLE);
      if (seen.length === 4) quoin(sides, k, 1.05, eaves - 0.35, PALE, 0.85, 0.5);
      if (way !== null) porch(d, w, way, detail);
    });
    d.belt(ring, eaves - 0.35, eaves + 0.12, 0.42, "boards", WHITE, (k) => seen.includes(k));
    if (detail) d.belt(ring, 1.0, 1.15, 0.16, "masonry:3", PALE, (k) => seen.includes(k));
    hip(
      d,
      [at[0] + (seen.length === 4 ? 0.1 : -0.8), at[1] - (seen.length === 4 ? 0.1 : -0.8), at[2] + 0.1, at[3] - 0.1],
      eaves + 0.05,
      top,
      seen.length === 4 ? 1.1 : 0,
      1.1,
      SLATE,
    );
    if (tower) cupola(d, tower, top, detail);
    else for (const q of [0.3, 0.7]) stack(d, at[0] + (at[1] - at[0]) * q, 8.5, top - 1, top + 2.2);
  }
  for (const [u, v, z] of [
    [0, 24, 19],
    [0, 42, 19],
    [49.9, 34, 15.5],
    [-49.9, 30, 15.5],
  ])
    stack(d, u, v, z - 1, z + 2.4);
  const [wall] = sidesOf([
      [7.6, 51.8],
      [-7.6, 51.8],
      [0, 40],
    ]),
    p = spot(wall);
  for (const [z, m] of [
    [0, 1],
    [-0.12, -1],
  ])
    d.face(
      [p(0, 0, 5.2 + z), p(wall.long, 0, 5.2 + z), p(wall.long, 9, 3.6 + z), p(0, 9, 3.6 + z)],
      [0, 1.6 * m, 9 * m],
      "boards",
      BOARD.map((v) => v * 0.8),
      [
        [0, 0, 9, 1],
        [wall.long, 0, 9, 1],
        [wall.long, 9, 9, 1],
        [0, 9, 9, 1],
      ],
    );
  for (let k = 0; k <= 4; k += 1) {
    const u = 0.2 + ((wall.long - 0.4) * k) / 4;
    s.bar(d.place(p(u, 8.8, -0.5)), d.place(p(u, 8.8, 3.5)), 0.22, "boards", [1, 0, 0], 0.22, BOARD);
  }
  const line: Side = { a: [-56, STREET], b: [56, STREET], way: [1, 0], n: [0, -1], long: 112 };
  for (const [a, b] of FENCE) {
    d.block(line, a + 56, b + 56, -1, 0.85, -0.22, 0.22, "masonry:0", RUBBLE);
    d.plate({ ...line, n: [0, 1] }, a + 56, b + 56, -1, 0.85, 0.22, "masonry:0", RUBBLE);
    d.block(line, a + 56, b + 56, 0.85, 1.0, -0.3, 0.3, "masonry:3", PALE, { top: true });
    d.plate({ ...line, n: [0, 1] }, a + 56, b + 56, 0.85, 1.0, 0.3, "masonry:3", PALE);
    for (const u of [a, b]) {
      s.bar(
        d.place([u, STREET, -1]),
        d.place([u, STREET, 1.7]),
        0.75,
        "masonry:3",
        [...FRAME.way([1, 0]).slice(0, 2), 0],
        0.75,
        STONE,
      );
      s.bar(
        d.place([u, STREET, 1.65]),
        d.place([u, STREET, 1.95]),
        0.95,
        "masonry:3",
        [...FRAME.way([1, 0]).slice(0, 2), 0],
        0.95,
        PALE,
      );
    }
  }
};
