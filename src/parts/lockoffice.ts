// @ts-nocheck
/**
 * The Lock Office of 1884 at the top of the Ottawa Locks, 3 Canal Lane, by Thomas Fuller: one storey and a half of rough coursed stone under a slate roof, a gable with a great round window towards the canal, a glazed bay to the south, a glazed porch to the north.
 * Outline from the map (OSM way 264165569). Shapes and stones after the photographs of the Canadian Register of Historic Places (1992, 2002), one of 1894 (Topley Studio, public domain) and one on Fotoshi (zzptichka, CC BY-SA 4.0), only looked at.
 * Guessed: all heights but the ridge, where the windows of the hill side sit to the half metre, what is behind the bay's shutters (they are drawn open), the size of the porch, which the map leaves out, and the board with the name.
 * Points are [along the canal front to the north, behind it], from its south corner.
 */
import { frameOf, pen, sidesOf } from "./classic.ts";
import { mason } from "./county.ts";
import { letters } from "./extras.ts";
import { hood, pierced, spot } from "./walls.ts";
import { word } from "./word.ts";

const FRAME = frameOf(137.85, [84.9, 473.47]),
  FLOOR = 64.22,
  EAVES = 2.95,
  RIDGE = 6.45,
  side = 3.7;
const STONE = [0.44, 0.42, 0.37],
  TRIM = [0.54, 0.52, 0.46],
  SLATE = [0.15, 0.165, 0.19],
  RED = [0.17, 0.05, 0.035],
  GLASS = [0.32, 0.3, 0.24],
  DARK = [0.045, 0.04, 0.04],
  LEAD = [0.22, 0.24, 0.26];
const W = 14.75,
  G0 = 8,
  OUT = -0.35,
  STEP = 5.3,
  V1 = 9.2,
  V2 = 9.65,
  BODY = [
    [0, 0],
    [G0, 0],
    [G0, OUT],
    [W, OUT],
    [W, V1],
    [STEP, V1],
    [STEP, V2],
    [0, V2],
  ];
const BAY = [
    [0, 5.3],
    [-0.75, 5.25],
    [-1.6, 4.25],
    [-1.6, 2.9],
    [-0.75, 2.0],
    [0, 1.95],
  ],
  PORCH = [
    [W, 1.4],
    [W + 2.1, 1.4],
    [W + 2.1, 4.5],
    [W, 4.5],
  ];
const onMap = (p) =>
  FRAME.place(p)
    .slice(0, 2)
    .map((v) => +v.toFixed(2));
export const LOCK_OFFICE = onMap([W / 2, V1 / 2]),
  LOCK_OFFICE_WALLS = [PORCH.map(onMap)];
const round = (mid, half, z0, z1, rise, more = {}) => ({
  u0: mid - half,
  u1: mid + half,
  z0,
  z1,
  rise,
  tone: GLASS,
  sash: RED,
  grid: [2, 2],
  bar: 0.07,
  ...more,
});

export const lockoffice = (s, x, y, detail) => {
  const d = pen(s, {
      ...FRAME,
      place: (p) => {
        const q = FRAME.place(p);
        return [q[0], q[1], q[2] + FLOOR];
      },
    }),
    { quoin } = mason(s, detail, d),
    sides = sidesOf(BODY),
    rim = (w, h, wide = 0.34) => {
      hood(d, w, h, { wide, out: 0.08, look: "masonry:3", tone: TRIM }, detail);
      if (detail)
        for (const [a, b] of [
          [h.u0 - wide, h.u0],
          [h.u1, h.u1 + wide],
        ])
          d.block(w, a, b, h.z0, h.z1 - h.rise, 0, 0.05, "masonry:3", TRIM);
      d.block(w, h.u0 - 0.2, h.u1 + 0.2, h.z0 - 0.18, h.z0, 0, 0.12, "masonry:3", TRIM, { top: true });
    };
  const great = round(3.375, 1.25, 1.0, 3.5, 1.25, { grid: [4, 3] }),
    holes = [
      [
        { u0: 2.45, u1: 3.4, z0: 0.08, z1: 2.25, look: "arch:1", tone: RED },
        round(6.1, 1.05, 0.85, 2.45, 0.55, { grid: [3, 2] }),
      ],
      [],
      [],
      [round(7.2, 0.55, 1.0, 2.45, 0.5)],
      [round(3.2, 0.6, 1.0, 2.5, 0.55), round(8.7, 0.32, 0.95, 2.5, 0.32, { grid: [1, 2] })],
      [],
      [round(2.6, 0.95, 0.85, 2.5, 0.65, { grid: [3, 2] })],
      [round(2.1, 0.55, 1.0, 2.45, 0.5)],
    ];
  sides.forEach((w, k) => {
    if (k === 2) return;
    const mine = holes[k];
    pierced(
      d,
      w,
      {
        from: -1.2,
        to: EAVES,
        skins: [
          [0.55, "masonry:0", STONE.map((v) => v * 0.86), 0.12],
          [99, "masonry:0", STONE],
        ],
        holes: mine,
        deep: 0.3,
      },
      detail,
    );
    for (const h of mine) if (h.rise) rim(w, h, h.u1 - h.u0 < 0.8 ? 0.22 : 0.32);
    if ([3, 6, 7].includes(k)) quoin(sides, k, 0.55, EAVES, TRIM, 0.62, 0.34);
  });
  quoin(sides, 1, 0.55, side - 0.55, TRIM, 0.7, 0.34);
  quoin(sides, 2, 0.55, side - 0.55, TRIM, 0.7, 0.34);
  /** The foot stands out before the wall: a sloped stone lies on it, and the corners are closed. */
  sides.forEach((w, k) => {
    if ([0, 2, 3, 4, 6, 7].includes(k)) {
      d.block(
        w,
        -0.12,
        0,
        -1.2,
        0.5,
        0,
        0.12,
        "masonry:0",
        STONE.map((v) => v * 0.86),
      );
      d.block(w, -0.15, 0, 0.5, 0.6, 0, 0.15, "masonry:3", TRIM, { top: true });
    }
    for (const [a, b] of k
      ? [[0, w.long]]
      : [
          [0, 2.45],
          [3.4, w.long],
        ])
      d.block(w, a, b, 0.5, 0.6, 0, 0.15, "masonry:3", TRIM, { top: true });
  });
  if (detail) {
    const h = holes[0][0];
    d.block(sides[0], h.u0 - 0.2, h.u1 + 0.2, h.z1, h.z1 + 0.3, 0, 0.07, "masonry:3", TRIM, { top: true, under: true });
  }
  /** The gable of the great window: its wall goes up past the roof to a point. */
  const w = sides[2],
    at = spot(w),
    L = w.long,
    peak = 7,
    m = L / 2;
  const { u0, u1, z0, rise } = great,
    spring = 2.25,
    jamb = STONE.map((v) => v * 0.9);
  pierced(
    d,
    w,
    {
      from: -1.2,
      to: z0,
      skins: [
        [0.55, "masonry:0", STONE.map((v) => v * 0.86), 0.12],
        [99, "masonry:0", STONE],
      ],
    },
    detail,
  );
  for (const [a, b] of [
    [0, u0],
    [u1, L],
  ])
    d.plate(w, a, b, z0, spring, 0, "masonry:0", STONE);
  /** The wall over the spring of the arch reaches past the eaves, so it is one piece on each side of the middle. */
  const n = detail ? 16 : 6,
    head = Array.from({ length: n + 1 }, (_, k) => {
      const t = Math.PI - (k / n) * Math.PI;
      return [m + Math.cos(t) * rise, spring + Math.sin(t) * rise];
    });
  for (const half of [
    [...head.slice(n / 2), [L, spring], [L, side], [m, peak]],
    [...head.slice(0, n / 2 + 1).reverse(), [0, spring], [0, side], [m, peak]],
  ])
    for (let k = 1; k + 1 < half.length; k += 1) {
      const t = [half[half.length - 1], half[k - 1], half[k]];
      d.face(
        t.map(([u, z]) => at(u, 0, z)),
        w.n,
        "masonry:0",
        STONE,
        t.map(([u, z]) => [u, z, L, 1]),
      );
    }
  const pane = [...head, [u1, z0], [u0, z0]],
    back = detail ? -0.3 : 0.04;
  d.face(
    pane.map(([u, z]) => at(u, back, z)),
    w.n,
    "pane:1",
    GLASS,
    pane.map(([u, z]) => [u - u0, z - z0, 2.5, 2.5]),
  );
  if (detail) {
    pane.forEach(([u, z], k) => {
      const [a, c] = pane[(k + 1) % pane.length],
        [e, f] = [c - z, u - a];
      d.face(
        [at(u, 0, z), at(a, 0, c), at(a, back, c), at(u, back, z)],
        [w.way[0] * e, w.way[1] * e, f],
        "masonry:3",
        jamb,
      );
    });
    for (const u of [-0.62, 0, 0.62])
      d.plate(w, m + u - 0.035, m + u + 0.035, z0, spring + Math.sqrt(rise ** 2 - u * u), back + 0.03, "plaster", RED);
    for (const z of [1.62, spring]) d.plate(w, u0, u1, z - 0.035, z + 0.035, back + 0.035, "plaster", RED);
  }
  hood(d, w, great, { wide: 0.28, out: 0.16, look: "masonry:3", tone: TRIM }, detail);
  hood(
    d,
    w,
    { ...great, u0: great.u0 - 0.28, u1: great.u1 + 0.28, z1: great.z1 + 0.28, rise: great.rise + 0.28 },
    { wide: 0.6, out: 0.06, look: "masonry:0", tone: TRIM.map((v) => v * 0.9) },
    detail,
  );
  for (const [a, b] of [
    [0, great.u0 - 0.28],
    [great.u1 + 0.28, L],
  ])
    d.block(w, a, b, 2.1, 2.28, 0, 0.12, "masonry:3", TRIM, { top: true, under: true });
  d.block(w, great.u0 - 0.3, great.u1 + 0.3, 0.8, 1.0, 0, 0.16, "masonry:3", TRIM, { top: true });
  if (detail) {
    d.block(w, m - 0.62, m + 0.62, 4.62, 5.5, 0, 0.05, "masonry:3", TRIM);
    d.plate(w, m - 0.34, m + 0.34, 4.8, 5.32, 0.07, "pane:1", RED, true);
  }
  for (const e of [-1, 1]) {
    s.bar(
      d.place(at(m + e * (m + 0.12), -0.18, side - 0.02)),
      d.place(at(m, -0.18, peak + 0.14)),
      0.44,
      "masonry:3",
      [0, 0, 1],
      0.26,
      TRIM,
    );
    d.block(w, m + e * m - 0.3, m + e * m + 0.3, side - 0.55, side + 0.08, -0.42, 0.14, "masonry:3", TRIM, {
      top: true,
      under: true,
    });
    const u = e < 0 ? G0 + 0.02 : W - 0.02;
    d.face(
      [
        [u, OUT, EAVES - 0.2],
        [u, 1.4, EAVES - 0.2],
        [u, 1.4, side],
        [u, OUT, side],
      ],
      [e, 0],
      "masonry:0",
      STONE,
      [
        [0, 3, 2, 1],
        [2, 3, 2, 1],
        [2, 4, 2, 1],
        [0, 4, 2, 1],
      ],
    );
    /** The roof behind the gable. */
    const c = G0 + m;
    d.face(
      [
        [c + e * (m + 0.05), OUT + 0.3, side - 0.1],
        [c, OUT + 0.3, peak - 0.25],
        [c, 4.7, peak - 0.25],
        [c + e * (m + 0.05), 4.7, side - 0.1],
      ],
      [e * 3.05, 0, m],
      "slate",
      SLATE,
      [
        [0, 0, 99, -99],
        [0, 4.5, 99, -99],
        [5, 4.5, 99, -99],
        [5, 0, 99, -99],
      ],
    );
  }
  /** The main roof. Its front begins behind the glass of the great window, which reaches higher than the eaves. */
  const [r0, r1, q0, q1, e] = [-0.35, W + 0.3, -0.35, V2 + 0.25, 4.4],
    up = (RIDGE - EAVES) / 4.75,
    slope = (list, way) =>
      d.face(
        list.map(([u, v, z]) => [u, v, z]),
        way,
        "slate",
        SLATE,
        list.map(([u, v, z]) => [way[0] ? v : u, (z - EAVES) * 1.7, 99, -99]),
      ),
    front = (u, v) => [u, v, EAVES + (v - q0) * up],
    crown0 = q0 + 4.75,
    crown1 = q1 - 4.75;
  slope([front(r0, q0), front(G0, q0), front(G0, crown0), front(r0 + e, crown0)], [0, -up, 1]);
  slope(
    [front(G0, 0.3), front(r1 - (0.3 - q0) * (e / 4.75), 0.3), front(r1 - e, crown0), front(G0, crown0)],
    [0, -up, 1],
  );
  slope(
    [
      [r1, q1, EAVES],
      [r0, q1, EAVES],
      [r0 + e, crown1, RIDGE],
      [r1 - e, crown1, RIDGE],
    ],
    [0, up, 1],
  );
  for (const [u, m] of [
    [r0, 1],
    [r1, -1],
  ])
    slope(
      [
        [u, q0, EAVES],
        [u, q1, EAVES],
        [u + m * e, crown1, RIDGE],
        [u + m * e, crown0, RIDGE],
      ],
      [-m * (RIDGE - EAVES), 0, e],
    );
  d.lid(
    [
      [r0 + e, crown0],
      [r1 - e, crown0],
      [r1 - e, crown1],
      [r0 + e, crown1],
    ],
    RIDGE,
    "metal",
    LEAD,
  );
  d.belt(
    [
      [-0.3, 0.05],
      [W + 0.25, 0.05],
      [W + 0.25, V2 + 0.2],
      [-0.3, V2 + 0.2],
    ],
    EAVES - 0.16,
    EAVES + 0.02,
    0.06,
    "plaster",
    LEAD,
    (k) => k !== 0,
  );
  d.block(sides[0], -0.3, G0, EAVES - 0.16, EAVES + 0.02, 0, 0.36, "plaster", LEAD, { under: true });
  /** A small dormer with a half round window over the door side. */
  const [f] = sidesOf([
      [3.6, 1.25],
      [5.4, 1.25],
      [4.5, 3],
    ]),
    q = spot(f),
    foot = EAVES + 1.02,
    tip = foot + 1.2;
  d.face([q(0, 0, foot), q(1.8, 0, foot), q(0.9, 0, tip)], f.n, "boards", RED);
  if (detail)
    d.face(
      [
        [-0.42, 0.12],
        [0.42, 0.12],
        [0.3, 0.42],
        [0, 0.55],
        [-0.3, 0.42],
      ].map(([u, z]) => q(0.9 + u, 0.03, foot + z)),
      f.n,
      "pane:1",
      GLASS,
    );
  for (const e of [-1, 1])
    d.face(
      [
        q(0.9 + e * 1.0, 0.12, foot - 0.08),
        q(0.9, 0.12, tip + 0.06),
        q(0.9, -1.75, tip + 0.06),
        q(0.9 + e * 1.0, -0.2, foot - 0.08),
      ],
      [e * 1.2, 0, 0.9],
      "slate",
      SLATE,
    );
  /** The chimney. */
  const p = (z) => d.place([9.6, 5.1, z]),
    way = [...FRAME.way([1, 0]).slice(0, 2), 0];
  s.bar(p(5.6), p(7.5), 0.75, "masonry:0", way, 1.15, STONE);
  s.bar(p(7.42), p(7.62), 0.95, "masonry:3", way, 1.35, TRIM);
  s.bar(p(7.6), p(7.78), 0.6, "plaster", way, 0.95, DARK);
  /** The bay: a stone foot, timber and glass, and a roof of slate that leans on the house. */
  const bay = sidesOf(BAY).slice(0, 5),
    crown = [1, 3.62, 4];
  bay.forEach((b) => {
    d.plate(b, 0, b.long, -1.2, 0.8, 0.06, "masonry:0", STONE);
    d.block(b, 0, b.long, 0.8, 0.95, 0, 0.12, "masonry:3", TRIM, { top: true });
    const n = Math.max(1, Math.round(b.long / 0.75));
    pierced(
      d,
      b,
      {
        from: 0.95,
        to: 2.85,
        skins: [[99, "boards", RED]],
        holes: Array.from({ length: n }, (_, k) => ({
          u0: (k * b.long) / n + 0.07,
          u1: ((k + 1) * b.long) / n - 0.07,
          z0: 1.1,
          z1: 2.65,
          tone: GLASS,
          sash: RED,
          grid: [1, 2],
          bar: 0.06,
          deep: 0.07,
        })).filter((h) => h.u1 - h.u0 > 0.2),
      },
      detail,
    );
    const [a, c] = [b.a, b.b].map(([u, v]) => [u - 0.18, v + (v - 3.62) * 0.08]);
    d.face([[...a, 2.82], [...c, 2.82], crown], [b.n[0], b.n[1], 1.1], "slate", SLATE, [
      [0, 0, 99, -99],
      [b.long, 0, 99, -99],
      [b.long / 2, 2, 99, -99],
    ]);
  });
  /** The porch: posts and glass on a low stone foot, a metal roof with three slopes. */
  const porch = sidesOf(PORCH).slice(0, 3);
  porch.forEach((b, k) => {
    d.plate(b, 0, b.long, -1.2, 0.35, 0.05, "masonry:0", STONE);
    const n = k === 1 ? 4 : 2;
    pierced(
      d,
      b,
      {
        from: 0.35,
        to: 2.6,
        skins: [[99, "boards", DARK]],
        holes: Array.from({ length: n }, (_, q2) => {
          const door = k === 1 && (q2 === 1 || q2 === 2);
          return {
            u0: (q2 * b.long) / n + 0.06,
            u1: ((q2 + 1) * b.long) / n - 0.06,
            z0: door ? 0.4 : 0.5,
            z1: 2.45,
            tone: [0.16, 0.18, 0.18],
            sash: DARK,
            grid: [1, door ? 1 : 2],
            bar: 0.06,
            deep: 0.06,
          };
        }),
      },
      detail,
    );
  });
  const o = 0.15,
    eave = [
      [W, 1.4 - o],
      [W + 2.1 + o, 1.4 - o],
      [W + 2.1 + o, 4.5 + o],
      [W, 4.5 + o],
    ];
  d.face(
    [
      [...eave[1], 2.6],
      [...eave[2], 2.6],
      [W, 3.6, 3.75],
      [W, 2.3, 3.75],
    ],
    [1.15, 0, 2.2],
    "metal",
    LEAD,
    [
      [0, 0, 9, -9],
      [3, 0, 9, -9],
      [2.2, 2.4, 9, -9],
      [0.9, 2.4, 9, -9],
    ],
  );
  d.face(
    [
      [...eave[0], 2.6],
      [...eave[1], 2.6],
      [W, 2.3, 3.75],
    ],
    [0, -1, 0.9],
    "metal",
    LEAD,
    [
      [0, 0, 9, -9],
      [2.2, 0, 9, -9],
      [0, 1.6, 9, -9],
    ],
  );
  d.face(
    [
      [...eave[3], 2.6],
      [...eave[2], 2.6],
      [W, 3.6, 3.75],
    ],
    [0, 1, 0.9],
    "metal",
    LEAD,
    [
      [0, 0, 9, -9],
      [2.2, 0, 9, -9],
      [0, 1.6, 9, -9],
    ],
  );
  /** The flagstaff at the gable and the board with the name beside the door. */
  s.bar(
    d.place([9.4, OUT - 0.5, 0]),
    d.place([9.4, OUT - 0.5, 9.5]),
    0.09,
    "plaster",
    [1, 0, 0],
    0.09,
    [0.62, 0.61, 0.58],
  );
  if (detail) {
    const b = sides[0];
    d.block(b, 3.7, 4.62, 1.5, 1.98, 0, 0.05, "boards", [0.05, 0.075, 0.055], { top: true, under: true });
    const n = d.way(b.n);
    for (const [text, z] of [
      ["LOCK OFFICE", 1.8],
      ["1884", 1.58],
    ])
      letters(
        s,
        {
          at: FRAME.place([4.16, -0.06]).slice(0, 2),
          face: (Math.atan2(n[1], n[0]) * 180) / Math.PI,
          from: FLOOR + z,
          out: 0.02,
          look: "plaster",
          tone: [0.62, 0.6, 0.52],
        },
        word(text, 0.11),
        true,
      );
  }
};
