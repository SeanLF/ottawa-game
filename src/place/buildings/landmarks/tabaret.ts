import { column, cornices, frameOf, front, pen, type Style, sidesOf } from "./classical-parts.ts";
import type { sheet } from "./mesh-sheet.ts";

type Point = number[];
type Sheet = ReturnType<typeof sheet>;
type Pen = ReturnType<typeof pen>;
type Side = ReturnType<typeof sidesOf>[number];
interface Draw extends Pen {
  s: Sheet;
}
interface FrontPlan {
  bays: number;
  end?: number;
  wide?: number;
  skip?: (k?: number, r?: number) => boolean;
}
interface PorticoSpec {
  mid: Point;
  n: Point;
  wide: number;
  deep: number;
  columns: number;
  gable?: number;
}

const STONE = [0.47, 0.425, 0.35],
  BASE = [0.4, 0.395, 0.38],
  STYLE: Style = {
    plinth: 3.1,
    order: 11.05,
    attic: 13.1,
    top: 17.1,
    rows: [
      [0.55, 2.45],
      [4.45, 7.05],
      [8.35, 10.65],
      [13.45, 15.5],
    ],
    stone: STONE,
    base: BASE,
    sash: [0.085, 0.1, 0.115],
  };
const IRON = [0.05, 0.045, 0.04],
  COPPER = [0.2, 0.34, 0.27],
  DARK = [0.075, 0.062, 0.052],
  ORDER: [number, number] = [STYLE.plinth, STYLE.order];
const PLAN: [Point, FrontPlan][] = [
  [[4, -47.5], { bays: 5 }],
  [[4, -29.9], { bays: 3, end: 1.2 }],
  [[-6.7, -29.9], { bays: 5, end: 0.4 }],
  [[-6.7, -14.1], { bays: 1, end: 0.6 }],
  [
    [-3.15, -14.1],
    {
      bays: 7,
      end: 0.5,
      wide: 1.5,
      skip: (k = 0, r = 0) => (r === 0 && k > 0 && k < 6) || (r === 3 && k > 0 && k < 6) || (r === 1 && k === 3),
    },
  ],
  [[-3.15, 10.8], { bays: 1, end: 0.6 }],
  [[-6.7, 10.8], { bays: 5, end: 0.4 }],
  [[-6.7, 26.6], { bays: 3, end: 1.2 }],
  [[4.2, 26.6], { bays: 5 }],
  [[4.2, 45.65], { bays: 13, skip: (k = 0, r = 0) => (r === 0 && k > 4 && k < 8) || (r === 1 && k === 6) }],
  [[-35.7, 45.65], { bays: 5 }],
  [[-35.7, 28.5], { bays: 4 }],
  [[-19.5, 28.5], { bays: 5 }],
  [[-19.5, 8.5], { bays: 0 }],
  [[-19.5, -9.5], { bays: 5 }],
  [[-19.5, -29.9], { bays: 4 }],
  [[-35.9, -29.9], { bays: 5 }],
  [[-35.9, -47.5], { bays: 13, skip: (k = 0, r = 0) => (r === 0 && k > 4 && k < 8) || (r === 1 && k === 6) }],
];
const BEHIND = [
  [-57, -19.5, -9.5, 8.5, 21.4, 5],
  [-57, -41.5, 8.5, 43.8, 11.1, 3],
  [-41.5, -19.5, 8.5, 28.5, 5.2, 1],
  [-58.3, -19.5, -29.9, -9.5, 4.4, 1],
  [-46.9, -35.9, -46.3, -29.9, 5, 1],
];
const box = (u0: number, u1: number, v0: number, v1: number): Point[] => [
  [u0, v0],
  [u1, v0],
  [u1, v1],
  [u0, v1],
];
const portico = (d: Draw, { mid, n, wide, deep, columns, gable }: PorticoSpec, detail: boolean) => {
  const way = [-n[1], n[0]],
    at = (u: number, e: number, z?: number): Point => [
      mid[0] + way[0] * u + n[0] * e,
      mid[1] + way[1] * u + n[1] * e,
      ...(z === undefined ? [] : [z]),
    ],
    h = wide / 2,
    r = 0.5,
    ring = [at(-h, -0.2), at(-h, deep), at(h, deep), at(h, -0.2)],
    seen = (k = 0): boolean => sidesOf(ring)[k].n[0] * n[0] + sidesOf(ring)[k].n[1] * n[1] > -0.5;
  sidesOf(ring).forEach((w, k) => {
    if (!seen(k)) return;
    d.plate(w, 0, w.long, -4, STYLE.plinth, 0, "masonry:0", BASE);
    d.plate(w, 0, w.long, STYLE.order, STYLE.attic, 0, "masonry:3", STONE);
  });
  d.lid(ring, STYLE.plinth, "masonry:0", BASE);
  d.face(
    ring.map((p) => [...p, STYLE.order]),
    [0, 0, -1],
    "masonry:3",
    STONE,
  );
  d.lid(ring, STYLE.attic, "metal", COPPER);
  cornices(d, ring, { ...STYLE, plinth: STYLE.plinth, top: -50 }, detail, seen);
  for (let k = 0; k < columns; k += 1)
    column(d, at(-h + 0.75 + (k * (wide - 1.5)) / (columns - 1), deep - 0.75), ...ORDER, r, n, STONE, detail);
  const front1: Side = { a: at(-h, deep), b: at(h, deep), way, n, long: wide },
    z = STYLE.attic;
  if (!gable) {
    const railRows: [Point, Point, Point, number][] = [
        [at(-h, deep - 0.25), way, n, wide],
        [at(-h, 0), n, [-way[0], -way[1]], deep - 0.25],
        [at(h, 0), n, way, deep - 0.25],
      ],
      rails: Side[] = railRows.map(([a, along, face, long]) => ({
        a,
        b: [a[0] + along[0] * long, a[1] + along[1] * long],
        way: along,
        n: face,
        long,
      }));
    for (const w of rails) {
      d.block(w, 0, w.long, z + 0.88, z + 1.12, -0.2, 0.2, "masonry:3", STONE, { top: true, under: true });
      d.block(w, 0, w.long, z, z + 0.18, -0.2, 0.2, "masonry:3", STONE, { top: true });
      const n1 = w.long > 5 ? columns - 1 : 1,
        each = w.long / n1;
      for (let k = 0; k <= n1; k += 1)
        d.block(
          w,
          Math.max(0, k * each - 0.35),
          Math.min(w.long, k * each + 0.35),
          z,
          z + 1.16,
          -0.24,
          0.24,
          "masonry:3",
          STONE,
          { top: true },
        );
      if (detail)
        for (let k = 0; k < n1; k += 1)
          for (let q = 1; q < 8; q += 1) {
            const u = k * each + 0.35 + ((each - 0.7) * q) / 8;
            d.block(w, u - 0.07, u + 0.07, z + 0.18, z + 0.88, -0.07, 0.07, "masonry:3", STONE);
          }
    }
    return;
  }
  const peak = z + gable,
    o = h + 0.85,
    e1 = deep + 0.85,
    slope = gable / o;
  d.face([at(-h, deep, z), at(h, deep, z), at(0, deep, peak - 0.25)], n, "masonry:3", STONE, [
    [0, z, wide, 1],
    [wide, z, wide, 1],
    [h, peak, wide, 1],
  ]);
  for (const e of [-1, 1]) {
    d.face(
      [at(e * o, e1, z), at(0, e1, peak), at(0, -0.1, peak), at(e * o, -0.1, z)],
      [way[0] * e * slope, way[1] * e * slope, 1],
      "metal",
      COPPER,
      [
        [0, 0, 9, -9],
        [o, 0, 9, -9],
        [o, deep, 9, -9],
        [0, deep, 9, -9],
      ],
    );
    d.face(
      [at(e * o, e1, z - 0.02), at(0, e1, peak), at(0, e1, peak - 0.55), at(e * (o - 0.55 / slope), e1, z - 0.02)],
      n,
      "masonry:3",
      STONE,
    );
    if (detail) {
      d.face(
        [
          at(e * (o - 0.55 / slope), e1, z),
          at(0, e1, peak - 0.55),
          at(0, deep, peak - 0.55),
          at(e * (o - 0.55 / slope), deep, z),
        ],
        [-way[0] * e * slope, -way[1] * e * slope, -1],
        "masonry:3",
        STONE,
      );
      for (let k = 1; k < 12; k += 1) {
        const u = (k / 12) * (h - 0.6),
          t = peak - 0.6 - u * slope;
        d.block(front1, h + e * u - 0.13, h + e * u + 0.13, t - 0.26, t, 0, 0.5, "masonry:3", STONE, { under: true });
      }
    }
  }
  if (detail) {
    const c = [...at(0, deep + 0.14), z + gable * 0.4],
      p = Array.from({ length: 16 }, (_, k) => {
        const t = (k / 16) * Math.PI * 2;
        return [c[0] + way[0] * Math.cos(t) * 1.05, c[1] + way[1] * Math.cos(t) * 1.05, c[2] + Math.sin(t) * 0.95];
      });
    d.face(p, n, "bronze", [0.22, 0.13, 0.065]);
  }
};
const stair = (
  d: Draw,
  { from, to, half, high }: { from: number; to: number; half: number; high: number },
  detail: boolean,
) => {
  const steps = 18,
    deep = (to - from) / steps,
    mid = -1.55;
  if (detail)
    for (let k = 0; k < steps; k += 1) {
      const u = to - k * deep,
        z = ((k + 1) * high) / steps;
      d.face(
        [
          [u, mid - half, z - high / steps],
          [u, mid + half, z - high / steps],
          [u, mid + half, z],
          [u, mid - half, z],
        ],
        [1, 0],
        "masonry:3",
        BASE,
      );
      d.face(
        [
          [u, mid - half, z],
          [u, mid + half, z],
          [u - deep, mid + half, z],
          [u - deep, mid - half, z],
        ],
        [0, 0, 1],
        "masonry:3",
        BASE.map((v) => v * 1.06),
      );
    }
  else
    d.face(
      [
        [to, mid - half, 0],
        [to, mid + half, 0],
        [from, mid + half, high],
        [from, mid - half, high],
      ],
      [1, 0, 1.6],
      "masonry:3",
      BASE,
    );
  for (const e of [-1, 1]) {
    const v = mid + e * (half + 0.8),
      w: Side = { a: [to + 0.6, v - 0.8], b: [to + 0.6, v + 0.8], way: [0, 1], n: [1, 0], long: 1.6 };
    d.block(w, 0, 1.6, -1, 2.35, from - to - 0.6, 0, "masonry:0", BASE, { top: true });
    d.block(w, -0.1, 1.7, 2.35, 2.6, from - to - 0.6, 0.1, "masonry:0", BASE, { top: true });
  }
  if (detail)
    for (const e of [-1, 1]) {
      const v = mid + e * 1.1,
        p = (u: number, z: number): Point => d.place([u, v, z]);
      d.s.bar(p(from, high + 0.95), p(to, 0.95), 0.07, "bronze", [0, 0, 1], 0.07, IRON);
      for (let k = 0; k <= 4; k += 1) {
        const t = k / 4,
          u = from + (to - from) * t,
          z = high * (1 - t);
        d.s.bar(p(u, z), p(u, z + 0.95), 0.06, "bronze", [1, 0, 0], 0.06, IRON);
      }
    }
};
const flights = (
  d: Draw,
  { mid, n, from, to }: { mid: Point; n: Point; from: number; to: number },
  detail: boolean,
) => {
  const way = [-n[1], n[0]],
    at = (u: number, e: number, z = 0): Point => [mid[0] + way[0] * u + n[0] * e, mid[1] + way[1] * u + n[1] * e, z],
    high = STYLE.plinth,
    land = 1.9,
    foot = 6.5,
    steps = 18,
    deep = (foot - land) / steps,
    origin = at(0, 0).slice(0, 2),
    w: Side = { a: origin, b: [origin[0] + way[0], origin[1] + way[1]], way, n, long: 1 },
    wall = to - 0.5;
  d.face(
    [at(-land, from, high), at(land, from, high), at(land, wall, high), at(-land, wall, high)],
    [0, 0, 1],
    "masonry:3",
    BASE,
  );
  for (const e of [-1, 1]) {
    if (detail)
      for (let k = 0; k < steps; k += 1) {
        const u = e * (foot - k * deep),
          z = ((k + 1) * high) / steps,
          v = u - e * deep;
        d.face(
          [at(u, from, z - high / steps), at(u, wall, z - high / steps), at(u, wall, z), at(u, from, z)],
          [way[0] * e, way[1] * e],
          "masonry:3",
          BASE,
        );
        d.face(
          [at(u, from, z), at(u, wall, z), at(v, wall, z), at(v, from, z)],
          [0, 0, 1],
          "masonry:3",
          BASE.map((c) => c * 1.06),
        );
      }
    else
      d.face(
        [at(e * foot, from, 0), at(e * foot, wall, 0), at(e * land, wall, high), at(e * land, from, high)],
        [way[0] * e, way[1] * e, 1.4],
        "masonry:3",
        BASE,
      );
    const top = [
      at(e * (land + 0.2), to, high + 1),
      at(e * (foot + 0.3), to, 1),
      at(e * (foot + 0.3), wall, 1),
      at(e * (land + 0.2), wall, high + 1),
    ];
    for (const [q, m] of [
      [to, 1],
      [wall, -1],
    ])
      d.face(
        [
          at(e * (land + 0.2), q, -1),
          at(e * (foot + 0.3), q, -1),
          at(e * (foot + 0.3), q, 1),
          at(e * (land + 0.2), q, high + 1),
        ],
        [n[0] * m, n[1] * m],
        "masonry:0",
        BASE,
        [
          [0, 0, 5, 1],
          [4.7, 0, 5, 1],
          [4.7, 2, 5, 1],
          [0, 5, 5, 1],
        ],
      );
    d.face(top, [way[0] * e, way[1] * e, 1.4], "masonry:0", BASE);
    d.face(
      [
        at(e * (foot + 0.3), wall, -1),
        at(e * (foot + 0.3), to, -1),
        at(e * (foot + 0.3), to, 1),
        at(e * (foot + 0.3), wall, 1),
      ],
      [way[0] * e, way[1] * e],
      "masonry:0",
      BASE,
    );
    const p = at(e * 1.75, to - 0.25).slice(0, 2);
    d.turned(
      p,
      [
        [0.16, high + 1.15],
        [0.07, high + 1.5],
        [0.06, high + 2.3],
        [0.17, high + 2.4],
      ],
      detail ? 10 : 5,
      "bronze",
      [0.05, 0.09, 0.075],
    );
    d.turned(
      p,
      Array.from({ length: detail ? 7 : 4 }, (_, k, q = detail ? 6 : 3) => [
        Math.max(0.29 * Math.sin((k / q) * Math.PI), 0.01),
        high + 2.68 - 0.29 * Math.cos((k / q) * Math.PI),
      ]),
      detail ? 12 : 6,
      "floor",
      [0.75, 0.7, 0.6],
    );
  }
  d.block(w, -land - 0.2, land + 0.2, -1, high + 1.15, wall, to, "masonry:0", BASE, { top: true });
  d.block(w, -land - 0.3, land + 0.3, high + 1, high + 1.2, wall - 0.08, to + 0.08, "masonry:0", BASE, {
    top: true,
    under: true,
  });
  if (detail) {
    d.plate({ ...w, a: at(0, to).slice(0, 2) }, -1.05, 1.05, 0.55, 1.1, 0.03, "flat", IRON);
    const arc = Array.from({ length: 13 }, (_, k) =>
      at(1.05 * Math.cos((k / 12) * Math.PI), to + 0.03, 1.1 + 1.05 * Math.sin((k / 12) * Math.PI)),
    );
    d.face(arc, n, "flat", IRON);
  }
};
export const tabaret = (s: Sheet, _x: number, _y: number, detail: boolean) => {
  const d: Draw = { ...pen(s, frameOf(30, [828.64, 432.86])), s },
    ring = PLAN.map(([p]) => p),
    sides = sidesOf(ring),
    street = (k = 0): boolean => k < 11 || k > 15;
  PLAN.forEach(([, how], k) => front(d, sides[k], how, STYLE, detail));
  cornices(d, ring, STYLE, detail, street);
  d.lid(ring, STYLE.top - 0.35, "flat");
  const over = STYLE.top - 0.35,
    [u0, u1, v0, v1] = [-18.8, -4, -28, 25],
    ridge = -11.4,
    up = 2.2,
    tin = [0.16, 0.16, 0.155];
  const roofs: [Point[], Point][] = [
    [
      [
        [u1, v0, over],
        [u1, v1, over],
        [ridge, v1 - 7, over + up],
        [ridge, v0 + 7, over + up],
      ],
      [up, 0, 7.4],
    ],
    [
      [
        [u0, v0, over],
        [u0, v1, over],
        [ridge, v1 - 7, over + up],
        [ridge, v0 + 7, over + up],
      ],
      [-up, 0, 7.4],
    ],
    [
      [
        [u0, v0, over],
        [u1, v0, over],
        [ridge, v0 + 7, over + up],
      ],
      [0, -up, 7],
    ],
    [
      [
        [u0, v1, over],
        [u1, v1, over],
        [ridge, v1 - 7, over + up],
      ],
      [0, up, 7],
    ],
  ];
  for (const [p, n] of roofs)
    d.face(
      p,
      n,
      "metal",
      tin,
      p.map(([u, v]) => [Math.abs(n[0]) > 0 ? v : u, 0, 9, -9]),
    );
  const dome = [-14, 0],
    sidesD = detail ? 32 : 12;
  d.turned(
    dome,
    [
      [7, 17.6],
      [7, 19.2],
      [5.5, 19.7],
    ],
    sidesD,
    "bronze",
    DARK,
  );
  d.turned(
    dome,
    [
      [5.4, 19.6],
      [5.4, 20.1],
      ...Array.from({ length: detail ? 7 : 4 }, (_, k, q = detail ? 6 : 3) => [
        5.2 * Math.cos((k / q) * Math.PI * 0.5),
        20.1 + 2.6 * Math.sin((k / q) * Math.PI * 0.5),
      ]),
    ],
    sidesD,
    "bronze",
    DARK,
  );
  if (detail)
    for (let k = 0; k < 16; k += 1) {
      const t = (k / 16) * Math.PI * 2,
        p = (a: number): Point =>
          d.place([
            dome[0] + Math.cos(t) * 5.26 * Math.cos(a),
            dome[1] + Math.sin(t) * 5.26 * Math.cos(a),
            20.12 + 2.64 * Math.sin(a),
          ]);
      for (let q = 0; q < 4; q += 1)
        s.bar(
          p((q / 4) * 1.45),
          p(((q + 1) / 4) * 1.45),
          0.1,
          "bronze",
          [0, 0, 1],
          0.1,
          DARK.map((v) => v * 1.5),
        );
    }
  for (const [a, b, c, e, high, floors] of BEHIND) {
    const r = box(a, b, c, e);
    for (const w of sidesOf(r)) {
      const wall = [
        [0, -4, w.long, high + 1000 * floors],
        [w.long, -4, w.long, high + 1000 * floors],
        [w.long, high, w.long, high + 1000 * floors],
        [0, high, w.long, high + 1000 * floors],
      ];
      d.face(
        [
          [...w.a, -4],
          [...w.b, -4],
          [...w.b, high],
          [...w.a, high],
        ],
        w.n,
        "rows:3",
        STONE.map((v) => v * 0.94),
        wall,
      );
    }
    d.belt(r, high - 0.35, high + 0.1, 0.2, "masonry:3", STONE);
    d.lid(r, high, "flat");
  }
  portico(d, { mid: [-3.15, -1.55], n: [1, 0], wide: 17.2, deep: 3.75, columns: 6, gable: 3.5 }, detail);
  stair(d, { from: 0.6, to: 6.4, half: 7.4, high: STYLE.plinth }, detail);
  const south = { mid: [-15.95, -47.5], n: [0, -1] },
    north = { mid: [-15.75, 45.65], n: [0, 1] };
  for (const p of [south, north]) {
    portico(d, { ...p, wide: 11.2, deep: 2.9, columns: 4 }, detail);
    flights(d, { ...p, from: 2.9, to: 6 }, detail);
  }
  for (const { a, n, z, w = 1.9, h = 2.9 } of [
    { a: [-3.15, -1.65], n: [1, 0], z: STYLE.plinth, w: 2.1, h: 3.3 },
    { a: south.mid, n: south.n, z: STYLE.plinth },
    { a: north.mid, n: north.n, z: STYLE.plinth },
  ]) {
    const side: Side = { a, b: [a[0] - n[1], a[1] + n[0]], n, way: [-n[1], n[0]], long: 1 };
    d.plate(side, -w / 2 - 0.3, w / 2 + 0.3, z, z + h + 0.95, 0.05, "masonry:3", STONE);
    d.plate(side, -w / 2, w / 2, z, z + h * 0.72, 0.1, "bronze", [0.1, 0.05, 0.03]);
    d.plate(side, -w / 2, w / 2, z + h * 0.75, z + h + 0.55, 0.1, "pane:1", STYLE.sash, true);
    if (detail)
      for (const e of [-1, 1]) {
        const u = (e * w) / 4;
        d.plate(side, u - w * 0.17, u + w * 0.17, z + 0.95, z + h * 0.66, 0.12, "pane:1", [0.05, 0.03, 0.02], true);
      }
  }
};
