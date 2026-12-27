// @ts-nocheck
/**
 * The first Centre Block of Parliament, 1866 to 1916, by Thomas Fuller and Chilion Jones, with the Victoria Tower of 1878. It burned on 3 February 1916.
 * It stood where the block of today stands and was as long (472 feet, 143.9 m), so the front of today gives the place and the scale: heights are measured on a photo straight from the front (Topley Studio, 1877 to 1880), the plan on the printed one of 1867 (G. E. Desbarats), colours after a photochrom of about 1900 (Detroit Photographic Company). All in the public domain.
 * Points are [along the front to the east, behind it], from the foot of the tower.
 */
import { frameOf, pen, sidesOf } from "./classic.ts";
import { hood, panel, pane, pointed, reveal, spot, storey } from "./gothic.ts";

export const FRAME = frameOf(30.457, [-225.8, 460.5]),
  FOOT = 87;
const RED = [0.36, 0.125, 0.08],
  OAK = [0.1, 0.055, 0.03];
export const RUBBLE = [0.43, 0.37, 0.285],
  TRIM = [0.52, 0.47, 0.385],
  SASH = [0.1, 0.075, 0.055],
  SLATE = [0.125, 0.12, 0.135],
  IRON = [0.045, 0.045, 0.05];
export const STONE = { look: "masonry:0", tone: RUBBLE, trim: TRIM, red: RED, sash: SASH };
const DRESSED = "masonry:3",
  square = (h, v0, v1) => [
    [-h, v0],
    [h, v0],
    [h, v1],
    [-h, v1],
  ];
/** The tower: half its width, where it begins and ends, and the middles of its four piers. */
const HALF = 4.7,
  DEEP = 9.4,
  WALL = 1,
  PIERS = [
    [-4.6, 0.1],
    [4.6, 0.1],
    [4.6, 9.3],
    [-4.6, 9.3],
  ],
  DOOR = { mid: 4.7, half: 1.75, from: -4, spring: 3.2, rise: 3.7 };
const STRINGS = [
  [8.35, 8.65],
  [13.45, 13.75],
  [20.25, 20.6],
];

const pinnacle = (d, p, detail) => {
  const { turned } = d,
    n = detail ? 8 : 4,
    r = 0.95;
  turned(
    p,
    detail
      ? [
          [1.2, -4],
          [1.2, 3.5],
          [r, 4.2],
          [r, 27.05],
          [1.15, 27.2],
          [1.15, 27.5],
          [r, 27.7],
          [r, 33.9],
          [1.3, 34.3],
          [1.3, 34.7],
          [r, 34.8],
        ]
      : [
          [1.1, -4],
          [r, 4.2],
          [r, 34],
          [1.25, 34.3],
          [r, 34.8],
        ],
    4,
    DRESSED,
    TRIM,
    false,
  );
  turned(
    p,
    detail
      ? [
          [r, 34.7],
          [r, 37.1],
          [1.12, 37.25],
          [1.12, 37.5],
          [0.92, 37.6],
          [0.92, 38.6],
          [1.08, 38.7],
          [1.08, 38.9],
          [0.72, 39.0],
          [0.72, 41.2],
          [0.95, 41.4],
          [0.95, 41.6],
          [0.62, 42.4],
          [0.08, 47.3],
        ]
      : [
          [r, 34.7],
          [0.92, 38.7],
          [0.75, 41.4],
          [0.05, 47.4],
        ],
    n,
    DRESSED,
    TRIM,
    false,
  );
  if (!detail) return;
  turned(
    p,
    [
      [0.08, 47.2],
      [0.26, 47.5],
      [0.08, 47.8],
      [0.02, 48.3],
    ],
    6,
    DRESSED,
    TRIM,
  );
  for (const [z, h, each] of [
    [35.1, 1.6, 0.86],
    [39.3, 1.6, 0.66],
  ])
    for (let k = 0; k < 8; k += 1) {
      const t = (k / 8) * Math.PI * 2,
        w = {
          a: [p[0] + Math.cos(t) * (each + 0.1), p[1] + Math.sin(t) * (each + 0.1)],
          way: [-Math.sin(t), Math.cos(t)],
          n: [Math.cos(t), Math.sin(t)],
          long: 1,
        };
      panel(
        d,
        w,
        pointed({ mid: 0, half: 0.15, from: z, spring: z + h * 0.8, rise: h * 0.2 }, 1),
        [],
        z < 36 ? 0 : -0.03,
        "flat",
        IRON,
      );
    }
};
/** The great pair of arches with the louvres of the bell stage. */
const bells = (d, w, detail) => {
  const each = [-1.72, 1.72].map((u) => ({ mid: HALF + u, half: 1.5, from: 21.3, spring: 28.2, rise: 3.3 })),
    slits = ({ mid }) => [-0.42, 0.42].map((u) => ({ mid: mid + u, half: 0.27, from: 23.8, spring: 27.6, rise: 0.6 }));
  if (!detail) {
    d.plate(w, 0, w.long, 20.4, 34.4, 0, "masonry:0", RUBBLE);
    for (const o of each) {
      panel(
        d,
        w,
        pointed(o, 1),
        [],
        0.03,
        "masonry:0",
        RUBBLE.map((v) => v * 0.72),
      );
      hood(d, w, o, 0.42, 0.05, "plaster", RED, 1);
      for (const q of slits(o)) panel(d, w, pointed(q, 1), [], 0.05, "flat", IRON);
    }
    return;
  }
  const holes = each.map((o) => pointed(o, 7));
  panel(
    d,
    w,
    [
      [0, 20.4],
      [w.long, 20.4],
      [w.long, 34.4],
      [0, 34.4],
    ],
    holes,
    0,
    "masonry:0",
    RUBBLE,
  );
  each.forEach((o, k) => {
    reveal(d, w, holes[k], 0, 0.6, DRESSED, TRIM);
    hood(d, w, o, 0.42, 0.07, DRESSED, RED, 7, 0);
    const inner = slits(o).map((q) => pointed(q, 3)),
      rose = Array.from({ length: 8 }, (_, q) => {
        const t = ((q + 0.5) / 8) * Math.PI * 2;
        return [o.mid + Math.cos(t) * 0.36, 29.5 + Math.sin(t) * 0.36];
      });
    panel(d, w, holes[k], [...inner, rose], -0.6, "masonry:0", RUBBLE);
    for (const h of [...inner, rose]) {
      reveal(d, w, h, -0.6, 0.25, DRESSED, TRIM);
      panel(
        d,
        w,
        h,
        [],
        -0.85,
        "slats",
        OAK.map((v) => v * 0.8),
        ([u, z]) => [z, u, 1, 1],
      );
    }
    for (const u of [-1.5, 1.5]) d.block(w, o.mid + u - 0.1, o.mid + u + 0.1, 21.3, 28.2, -0.3, 0.02, DRESSED, TRIM);
    d.face(
      [
        [o.mid - 1.5, 0],
        [o.mid + 1.5, 0],
        [o.mid + 1.5, -0.6],
        [o.mid - 1.5, -0.6],
      ].map(([u, e]) => spot(w, u, 21.3 - e, e)),
      [w.n[0], w.n[1], 1],
      DRESSED,
      TRIM,
    );
  });
  for (let u = 1.35; u < w.long - 1.1; u += 0.62)
    d.block(w, u, u + 0.3, 32.7, 33.95, 0, 0.16, DRESSED, TRIM, { under: true });
  d.block(w, 0.9, w.long - 0.9, 32.35, 32.6, 0, 0.14, DRESSED, TRIM, { top: true, under: true });
};
/** The gable of the clock with the slates behind it. */
const gable = (d, w, detail) => {
  const { s, face, place } = d,
    m = HALF,
    half = 3.75,
    foot = 34.4,
    low = 37.7,
    top = 45.3,
    clock = { mid: m, half: 1.75, from: 35.5, spring: 37.6, rise: 3.6 },
    ring = [
      [m - half, foot],
      [m + half, foot],
      [m + half, low],
      [m, top],
      [m - half, low],
    ],
    deep = HALF - 0.5;
  if (detail) {
    const hole = pointed(clock, 5);
    panel(d, w, ring, [hole], 0, "masonry:0", RUBBLE);
    reveal(d, w, hole, 0, 0.35, DRESSED, TRIM);
    panel(
      d,
      w,
      hole,
      [],
      -0.35,
      DRESSED,
      TRIM.map((v) => v * 0.8),
    );
    hood(d, w, clock, 0.3, 0.06, DRESSED, RED, 5, 0);
  } else {
    panel(d, w, ring, [], 0, "masonry:0", RUBBLE);
  }
  const n = detail ? 24 : 8,
    disc = (r, e, look, tone) =>
      panel(
        d,
        w,
        Array.from({ length: n }, (_, k) => {
          const t = (k / n) * Math.PI * 2;
          return [m + Math.cos(t) * r, 37.4 + Math.sin(t) * r];
        }),
        [],
        e,
        look,
        tone,
      ),
    back = detail ? -0.3 : 0.03;
  disc(1.12, back, "bronze", IRON);
  disc(1.0, back + 0.03, "plaster", [0.6, 0.57, 0.48]);
  for (const e of [-1, 1]) {
    const slope = (top - low) / half,
      at = (u, z, q) => place(spot(w, m + e * u, z, q)),
      way = [w.way[0] * e * slope, w.way[1] * e * slope, 1];
    face(
      [spot(w, m + e * half, low, 0), spot(w, m, top, 0), spot(w, m, top, -deep), spot(w, m + e * half, low, -deep)],
      way,
      "slate",
      SLATE,
      [
        [0, 0, 9, -9],
        [0, 8, 9, -9],
        [deep, 8, 9, -9],
        [deep, 0, 9, -9],
      ],
    );
    s.bar(at(half + 0.1, low - 0.1, -0.05), at(0, top + 0.12, -0.05), 0.5, DRESSED, [0, 0, 1], 0.36, TRIM);
  }
  if (detail)
    d.turned(
      spot(w, m, 0, -0.05).slice(0, 2),
      [
        [0.22, top],
        [0.16, top + 0.5],
        [0.4, top + 0.8],
        [0.12, top + 1.1],
        [0.02, top + 1.7],
      ],
      6,
      DRESSED,
      TRIM,
    );
};
/** The roof with its louvred head, the iron crown and the staff. */
const crown = (d, detail) => {
  const { s, turned, place } = d,
    mid = [0, DEEP / 2],
    at = (r, k, z) => {
      const t = ((k + 0.5) / 8) * Math.PI * 2;
      return place([mid[0] + Math.cos(t) * r, mid[1] + Math.sin(t) * r, z]);
    },
    body = [
      [4.3, 36.8],
      [3.95, 40.6],
      [3.55, 44.8],
      [3.28, 48.2],
    ];
  const seams = body.slice(1).flatMap(([r, z], k) => {
    const [q, y] = body[k],
      rows = 3;
    return Array.from({ length: rows }, (_, e) => {
      const t = (e + 1) / rows,
        a = q + (r - q) * t,
        b = y + (z - y) * t;
      return [
        [a, b - 0.12],
        [a + 0.09, b - 0.1],
        [a + 0.09, b],
      ];
    }).flat();
  });
  turned(mid, detail ? [body[0], ...seams] : body, 8, "slate", SLATE, false);
  turned(
    mid,
    [
      [3.5, 48.15],
      [3.5, 48.6],
      [3.25, 48.7],
      [3.32, 49.7],
      [3.18, 51.1],
      [2.78, 52.4],
      [2.35, 53.2],
      [2.65, 53.3],
      [2.65, 53.65],
      [0.01, 53.75],
    ].filter((_, k) => detail || k % 2 === 0 || k === 9),
    8,
    "metal",
    [0.12, 0.115, 0.12],
    false,
  );
  const wide = detail ? 0.1 : 0.2,
    rib = [
      [1.95, 53.6],
      [1.95, 56.4],
      [1.6, 57.7],
      [0.85, 59.1],
      [0.3, 60.1],
      [0.05, 60.9],
    ].filter((_, k) => detail || (k !== 2 && k !== 4));
  for (let k = 0; k < 8; k += 1) {
    for (let q = 1; q < rib.length; q += 1)
      s.bar(at(rib[q - 1][0], k, rib[q - 1][1]), at(rib[q][0], k, rib[q][1]), wide, "bronze", [0, 0, 1], wide, IRON);
    s.bar(at(1.95, k, 56.4), at(1.95, k + 1, 56.4), wide, "bronze", [0, 0, 1], wide, IRON);
    if (!detail) continue;
    s.bar(at(1.95, k, 54.5), at(1.95, k + 1, 54.5), 0.08, "bronze", [0, 0, 1], 0.08, IRON);
    s.bar(at(2.0, k, 56.4), at(2.12, k, 57.3), 0.07, "bronze", [0, 0, 1], 0.07, IRON);
    for (const t of [0.25, 0.5, 0.75]) {
      const [p, q] = [at(1.95, k, 53.6), at(1.95, k + 1, 53.6)],
        f = p.map((v, e) => v + (q[e] - v) * t);
      s.bar(f, [f[0], f[1], t === 0.5 ? 56.4 : 54.5], 0.05, "bronze", [1, 0, 0], 0.05, IRON);
    }
    for (let q = 0; q < 4; q += 1) {
      const t = (q + 0.5) / 4,
        on = (r, z) => {
          const [a, b] = [at(r, k, z), at(r, k + 1, z)];
          return a.map((v, e) => v + (b[e] - v) * t);
        };
      s.bar(on(3.62, 49.0), on(3.45, 51.1), 0.42, "flat", [0, 0, 1], 0.1, IRON);
      s.bar(on(3.75, 48.9), on(3.3, 51.9), 0.12, "metal", [0, 0, 1], 0.3, [0.16, 0.15, 0.15]);
    }
  }
  s.bar(place([...mid, 60.6]), place([...mid, 72.6]), 0.17, "plaster", [1, 0, 0], 0.17, [0.55, 0.53, 0.48]);
};
/** The dials: height of their middle over the foot, metres before the middle of the tower, radius, and the way of the first one. */
export const DIAL = { up: 37.4, out: HALF - 0.24, r: 1, turn: ((90 - 30.457) * Math.PI) / 180 },
  TOWER = FRAME.place([0, DEEP / 2]).slice(0, 2);
export const victoria = (s, x, y, detail) => {
  const d = { ...pen(s, FRAME), s },
    ring = square(HALF, 0, DEEP),
    sides = sidesOf(ring),
    L = HALF * 2;
  sides.forEach((w, k) => {
    const back = k === 2;
    if (!back) {
      const arch = pointed(DOOR, detail ? 7 : 2),
        edge = [[0, -4], arch[0], ...arch.slice(2).reverse(), arch[1], [L, -4], [L, 8.5], [0, 8.5]];
      panel(d, w, edge, [], 0, "masonry:0", RUBBLE);
      hood(d, w, DOOR, 0.5, 0.08, DRESSED, RED, detail ? 7 : 2, 0);
      reveal(d, w, arch, 0, WALL, DRESSED, TRIM, (q) => q !== 0);
      const inner = { ...w, a: spot(w, 0, 0, -WALL).slice(0, 2), n: w.n.map((v) => -v) };
      panel(
        d,
        inner,
        edge,
        [],
        0,
        DRESSED,
        RUBBLE.map((v) => v * 0.8),
      );
      if (detail) {
        hood(d, w, { ...DOOR, half: DOOR.half + 0.5, rise: DOOR.rise + 0.65 }, 0.22, 0.16, DRESSED, TRIM, 7, 0);
        for (const e of [-1, 1])
          for (const u of [0.12, 0.5])
            d.turned(
              spot(w, HALF + e * (DOOR.half + u), 0, 0.1).slice(0, 2),
              [
                [0.2, 0.1],
                [0.12, 0.45],
                [0.11, 2.8],
                [0.2, 3.2],
              ],
              8,
              "plaster",
              TRIM,
            );
      }
      storey(
        d,
        w,
        [0, L, 8.5, 13.6],
        [-2, -1, 0, 1, 2].map((q) => ({
          mid: HALF + q * 1.3,
          half: 0.38,
          from: 9.1,
          spring: 11.3,
          rise: 0.8,
          rim: 0.2,
        })),
        STONE,
        detail,
      );
      storey(
        d,
        w,
        [0, L, 13.6, 20.4],
        [-2.3, -1.2, 1.2, 2.3].map((q) => ({
          mid: HALF + q,
          half: 0.24,
          from: 15.5,
          spring: 18.4,
          rise: 0.55,
          rim: 0.2,
        })),
        STONE,
        detail,
      );
    } else d.plate(w, 0, L, 13, 20.4, 0, "masonry:0", RUBBLE);
    bells(d, w, detail);
    gable(d, w, detail);
  });
  const door = { ...sides[0], a: [-HALF, DEEP - WALL] };
  d.plate(
    door,
    0,
    L,
    -4,
    8.5,
    0,
    DRESSED,
    RUBBLE.map((v) => v * 0.8),
  );
  const leaf = { ...DOOR, half: 1.35, from: 0.15, spring: 2.9, rise: 2.4 };
  hood(d, door, leaf, 0.35, 0.08, DRESSED, RED, detail ? 6 : 1, 0);
  pane(d, door, pointed(leaf, detail ? 6 : 1), 0.05, "arch:1", TRIM);
  d.face(
    [...square(HALF - WALL + 0.1, WALL - 0.1, DEEP - WALL + 0.1)].map((p) => [...p, 8.2]),
    [0, 0, -1],
    DRESSED,
    RUBBLE.map((v) => v * 0.8),
  );
  d.lid(ring, 36.9, "slate", SLATE);
  for (const [z0, z1] of STRINGS) {
    d.belt(ring, z0, z1, 0.14, DRESSED, TRIM, (k) => k !== 2 || z0 > 18);
    if (detail)
      for (const p of PIERS)
        d.belt(
          [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ].map(([a, b]) => [p[0] + a * 0.95, p[1] + b * 0.95]),
          z0,
          z1,
          0.14,
          DRESSED,
          TRIM,
        );
  }
  d.belt(ring, 34, 34.65, 0.5, DRESSED, TRIM);
  for (const p of PIERS) pinnacle(d, p, detail);
  crown(d, detail);
};
/** Where the tower keeps people out: one walks through its arches, as the carriages did. */
const piece = (u0, u1, v0, v1) =>
    [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ].map((p) => FRAME.place(p).slice(0, 2)),
  M = HALF - DOOR.half;
export const TOWER_WALLS = [-1, 1]
  .flatMap((e) =>
    [
      [e * DOOR.half, e * 5.7, -0.9, WALL],
      [e * (HALF - WALL), e * 5.7, -0.9, M],
      [e * (HALF - WALL), e * 5.7, DEEP - M, DEEP + 1],
    ].map(([a, b, v0, v1]) => piece(Math.min(a, b), Math.max(a, b), v0, v1)),
  )
  .concat([piece(-HALF, HALF, DEEP - WALL, DEEP + 1)]);
