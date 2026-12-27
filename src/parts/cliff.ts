// @ts-nocheck
/**
 * Cliff Energy Centre, the heating and cooling plant of the federal buildings, built into the cliff west of the Supreme Court: a curtain of bronze mesh in soft folds along the river, two chimneys of mirror steel on the park over it, and a stack of dark boxes with great windows at its west end.
 * Outline and place from the map (OSM way 1282487454, ground of the site way 838327445). Levels from our own ground: the yard 46 m, the park 66.95 m, as high as the plateau of the court. Shapes after pictures of the designers and of the finished site, only looked at.
 * Guessed: how many folds, where the three arches stand, the height of the chimneys (31 m, by the court beside them in a picture), planters and lawns, and all that lies behind the glass.
 */
import { against, body, clear, draped, facing, level, range, showcase, shrub, smooth, upright } from "./shell.ts";

export const YARD = 46,
  PARK = 66.95;
const TURN = (26 * Math.PI) / 180,
  C = Math.cos(TURN),
  S = Math.sin(TURN),
  LOW = 45.2,
  EDGE = 108.4,
  DRUM = [4, -6, 6];
const MESH = [0.4, 0.325, 0.24],
  BRONZE = [0.075, 0.058, 0.045],
  DARK = [0.012, 0.011, 0.01],
  PAVE = [0.5, 0.485, 0.445],
  TAR = [0.07, 0.07, 0.072],
  RUST = [0.13, 0.07, 0.04],
  RAW = [0.42, 0.4, 0.36],
  SEAT = [0.36, 0.24, 0.14];
const fix = (p) => p.map((v) => +v.toFixed(2));
/** along: metres eastward on the line of the curtain from its west end; out: metres towards the river. */
export const along = (u, v) => [-867 + C * u - S * v, 104.6 + S * u + C * v];
/** The same for the great box in the west, which stands turned: westward along its window, and out towards the river. */
const west = (a, o) => [-889.6 - 0.694 * a - 0.7198 * o, 98.1 - 0.7198 * a + 0.694 * o];
/** The curtain at a place along it: t is 0 at its foot and 1 at its upper edge. */
const fold = (u, t) => {
  const w = u + 1.5 * Math.sin(u * 0.21) + 3.4 * (1 - t) * Math.sin(u * 0.05 + 0.6);
  const deep = 3.7 + 1.3 * Math.sin(u * 0.13 + 1),
    swell = Math.abs(Math.sin((Math.PI * w) / 8.9)) ** 0.62;
  return deep * swell * (0.7 + 0.3 * t) - 2.1 + 0.4 * (1 - t) * Math.sin(w * 1.42 + 2 * t) + 0.9 * (1 - t) ** 2;
};
const PATH = (each) => [
  ...range(Math.round((EDGE - DRUM[0]) / each)).map((k) => ({ u: EDGE - k * each })),
  ...range(Math.round(12 / each) + 1).map((k) => ({ u: DRUM[0], turn: (k / Math.round(12 / each)) * 1.9 })),
];
const onCurtain = ({ u, turn = 0 }, t) => {
  const calm = turn ? Math.max(0.15, 1 - turn) : 1,
    v = fold(u - turn * DRUM[2], t) * calm;
  return turn ? along(DRUM[0] - Math.sin(turn) * (DRUM[2] + v), DRUM[1] + Math.cos(turn) * (DRUM[2] + v)) : along(u, v);
};
export const ARCHES = [
  [78, 13, 5.6],
  [47, 9, 4.2],
  [17, 13, 6.2],
];
const footOf = ({ u, turn }) =>
  turn
    ? LOW
    : ARCHES.reduce((z, [at, wide, high]) => {
        const q = 1 - ((u - at) / (wide / 2)) ** 2;
        return q > 0 ? Math.max(z, YARD - 0.1 + high * Math.sqrt(q)) : z;
      }, LOW);
const OUT = 0.35,
  outer = (p, by) => {
    const [a, b] = [onCurtain(p, 1), p.turn ? [along(DRUM[0], DRUM[1]), 1] : [along(p.u, -99), 1]],
      [x, y] = [a[0] - b[0][0], a[1] - b[0][1]],
      l = Math.hypot(x, y);
    return [a[0] + (x / l) * by, a[1] + (y / l) * by];
  },
  RIM = PATH(0.9).map((p) => outer(p, OUT));
/** The skirt of mesh under the great box: along its front, round its corner and up the slope. */
const SKIRT = (each, t) => {
  const wave = (q) =>
      3.8 * (1 - t) ** 1.6 + (0.5 + 1.1 * (1 - t)) * Math.abs(Math.sin(q * 0.32 + t * 0.9)) ** 0.7 - 1.9,
    R = 7;
  return [
    ...range(Math.round(17 / each))
      .map((k) => -4 + k * each)
      .map((a) => west(a, wave(a))),
    ...range(Math.round(11 / each) + 1)
      .map((k) => (k / Math.round(11 / each)) * (Math.PI / 2))
      .map((q) => {
        const r = R + wave(13 + q * R);
        return west(13 + Math.sin(q) * r, -R + Math.cos(q) * r);
      }),
    ...range(Math.round(26 / each))
      .map((k) => -R - (k + 1) * each)
      .map((o) => west(13 + R + wave(24 - o), o)),
  ];
};
/** The edge of the park and of the roofs that belong to it. */
const TOP = against(
  [
    ...RIM,
    along(-13, -7.2),
    west(-1.2, -10.5),
    west(-1.2, 3),
    west(20.5, 3),
    west(20.5, -47.5),
    [-861, 42],
    [-849, 51],
    [-830, 64],
    [-748, 116],
    [-757, 127],
    [-769.8, 152.2],
  ].map((p) => fix(p)),
);
export const CHIMNEYS = [
  [72, -28],
  [12, -31],
].map(([u, v]) =>
  smooth(
    [
      [-3, -1.6],
      [3, -1.6],
      [4.3, -0.9],
      [4.3, 0.9],
      [3, 1.6],
      [-3, 1.6],
      [-4.3, 0.9],
      [-4.3, -0.9],
    ],
    3,
  ).map(([p, q]) => fix(along(u + p, v + q))),
);
const LIFT = range(20).map((k) =>
    fix(along(-9 + Math.cos((k / 10) * Math.PI) * 2.6, -4.6 + Math.sin((k / 10) * Math.PI) * 2.6)),
  ),
  SCREEN = [
    [-13.6, -9],
    [-12.4, -9],
    [-15.6, -28],
    [-16.8, -28],
  ].map(([u, v]) => fix(along(u, v)));
const BEDS = [
  [101, -10, 14, 3.2, 2],
  [84, -11.5, 12, 3, -2],
  [66, -10.5, 14, 3.4, 2.5],
  [48, -11.5, 13, 3.2, -2.4],
  [29, -11, 14, 3.6, 2.4],
  [9, -14, 11, 3.6, -2],
  [92, -5, 4, 1.5, 0.8],
  [61, -5.4, 4.4, 1.5, -0.8],
  [38, -5.2, 4, 1.5, 0.8],
  [20, -5.4, 4.4, 1.6, -0.9],
].map(([u, v, l, w, lean]) =>
  against(
    [
      [u - l / 2, v - w / 2 + lean / 2],
      [u + l / 2 - 1.4, v - w / 2],
      [u + l / 2, v + w / 2 - lean / 3],
      [u - l / 2 + 1.6, v + w / 2],
    ].map(([p, q]) => fix(along(p, q))),
  ),
);
const ROOF_BEDS = [
  [4, -20, 5, 3],
  [13.5, -24, 7, 3.4],
  [6, -30, 6, 3],
  [15, -35, 6, 4],
].map(([a, o, l, w]) =>
  against(
    [
      [a - l / 2, o - w / 2],
      [a + l / 2 - 1, o - w / 2 + 0.6],
      [a + l / 2, o + w / 2],
      [a - l / 2 + 1.2, o + w / 2 - 0.5],
    ].map(([p, q]) => fix(west(p, q))),
  ),
);
const GREEN = against(
  [
    [106, -15],
    [80, -16.5],
    [62, -14.6],
    [40, -16.4],
    [22, -15],
    [14, -18.5],
    [-2, -24],
    [-4, -38],
    [-4, -53.5],
    [15.5, -51.8],
    [111, -41.4],
    [107.4, -28],
  ].map(([u, v]) => fix(along(u, v))),
);
/** Paths that wind through the lawn: places on them and how wide they are. */
const PATHS = [
  [
    [
      [104, -14],
      [97, -24],
      [84, -29],
      [72, -36],
      [55, -33],
      [40, -26],
      [26, -33],
      [12, -38],
      [2, -44],
      [-3, -52],
    ],
    2.6,
  ],
  [
    [
      [88, -15],
      [92, -27],
      [97, -40],
    ],
    2.4,
  ],
  [
    [
      [58, -14],
      [52, -22],
      [55, -33],
      [48, -42],
      [44, -49],
    ],
    2.6,
  ],
  [
    [
      [34, -14],
      [40, -26],
      [30, -42],
      [18, -47],
      [2, -44],
    ],
    2.2,
  ],
  [
    [
      [72, -36],
      [80, -43],
      [97, -40],
      [109, -36],
    ],
    2.2,
  ],
].map(([line, wide]) => [
  line
    .slice(1)
    .flatMap((c, k) => {
      const b = line[k],
        a = line[Math.max(0, k - 1)],
        d = line[Math.min(line.length - 1, k + 2)];
      return range(5).map((n) => {
        const t = n / 5;
        return along(
          ...[0, 1].map(
            (i) =>
              0.5 *
              (2 * b[i] +
                (c[i] - a[i]) * t +
                (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t +
                (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t ** 3),
          ),
        );
      });
    })
    .concat([along(...line.at(-1))]),
  wide,
]);
const YARDS = [
    [-24, -6.8],
    [98, -6.8],
    [101, -2],
    [99, 4],
    [92, 8.6],
    [80, 10],
    [30, 10.4],
    [-16, 10.4],
    [-23, 8],
  ].map(([u, v]) => fix(along(u, v))),
  HUT = [
    [0, -47],
    [6, -45.6],
    [5, -42],
    [-1, -43.4],
  ].map(([u, v]) => fix(along(u, v)));
const BENCH = range(13).map((k) => {
  const t = -0.7 + (k / 12) * 1.4;
  return west(10 + Math.sin(t) * 13, -21 + Math.cos(t) * 13);
});

/** For the page: a level floor, walls and rails with the height each of them has, and the ground cleared. */
export const CLIFF_DECKS = [
  {
    rings: [TOP.map(([x, y]) => [x, y, 0, 0])],
    grid: { x: TOP[0][0], y: TOP[0][1], n: 2, z: [PARK, PARK, PARK, PARK] },
  },
];
const stops = (line, tall, base, closed = false) =>
  (closed ? [...line, line[0]] : line).slice(1).flatMap((b, k) => [...fix(line[k]), ...fix(b), 0.01, tall, base, -1]);
const FRONT = PATH(3).map((p) => (p.turn || footOf(p) < YARD + 2 ? onCurtain(p, 0) : along(p.u, -4.4)));
const RAIL = [...RIM, along(-6.2, -7.1)],
  WEST_RAIL = [west(-1, -10), west(-1, 2.8), west(20.3, 2.8), west(20.3, -47.3), [-861.2, 42.2]],
  EAST_RAIL = [[-762.6, 138], [-769.6, 151.8], RIM[0]];
export const CLIFF_EDGES = [
  ...stops(FRONT, 14, YARD - 0.2),
  ...stops([...[along(-2, -8)], along(-21, -8), west(-4, -1)], 14, YARD - 0.2),
  ...stops(SKIRT(3, 0), 14, YARD - 0.5),
  ...stops(RAIL, 1.1, PARK),
  ...stops(WEST_RAIL, 1.1, PARK),
  ...stops(EAST_RAIL, 1.1, PARK),
  ...stops(LIFT, 6, PARK, true),
  ...stops(SCREEN, 3.2, PARK, true),
  ...stops(HUT, 3, PARK, true),
  ...[...BEDS, ...ROOF_BEDS].flatMap((r) => stops(r, 0.55, PARK, true)),
  ...stops(BENCH, 0.5, PARK),
];
/** Trees of the map that stand in the yard, on the terrace or in a chimney. */
export const CLIFF_CLEARS = [
  ...range(14).map((k) => [...along(104 - k * 8, 6), 8.5]),
  ...range(14).map((k) => [...along(104 - k * 8, -5), 8]),
  ...range(5).map((k) => [...west(10, 6 - k * 11), 13]),
  ...[
    [72, -28],
    [12, -31],
  ].map(([u, v]) => [...along(u, v), 6]),
].map(fix);

export const cliff = (s, _x, _y, fine) => {
  const each = fine ? 0.75 : 2.2,
    tiers = fine ? 10 : 4,
    path = PATH(each),
    net = range(tiers + 1).map((r) =>
      path.map((p) => {
        const t = r / tiers,
          low = footOf(p),
          top = PARK - 0.35,
          z = low + (top - low) * t;
        return [...onCurtain(p, (z - LOW) / (top - LOW)), z];
      }),
    );
  draped(s, net, "mesh", MESH);
  for (const [at, wide, high] of ARCHES) {
    const line = [
      along(at + wide / 2 + 4, -2.4),
      along(at + wide / 2 + 4, -6),
      along(at - wide / 2 - 4, -6),
      along(at - wide / 2 - 4, -2.4),
    ];
    upright(s, line, LOW, YARD + high + 4, "plaster", DARK);
    level(s, line, YARD + high + 4, "plaster", DARK, { under: true });
    if (fine)
      upright(
        s,
        [along(at + 3, -5.9), along(at - 3, -5.9)],
        YARD,
        YARD + Math.min(4.2, high - 0.6),
        "metal",
        [0.1, 0.1, 0.1],
      );
  }
  level(s, TOP, PARK, "court", PAVE);
  upright(s, TOP, PARK - 0.4, PARK, "court", PAVE, { closed: true });
  for (const k of range(path.length - 1))
    facing(
      s,
      [outer(path[k], -0.4), outer(path[k + 1], -0.4), outer(path[k + 1], OUT), outer(path[k], OUT)].map((p) => [
        ...p,
        PARK - 0.4,
      ]),
      [0, 0, -1],
      "court",
      PAVE,
    );
  level(s, YARDS, YARD + 0.07, "court", TAR);
  level(s, GREEN, PARK + 0.05, "grass", undefined);
  for (const [line, wide] of PATHS)
    for (const [k, [a, b]] of line.slice(1).map((b, k) => [k, [line[k], b]])) {
      const side = (i) => {
          const [p, q] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]],
            l = Math.hypot(q[0] - p[0], q[1] - p[1]);
          return [((q[1] - p[1]) / l) * (wide / 2), ((p[0] - q[0]) / l) * (wide / 2)];
        },
        [m, n] = [side(k), side(k + 1)];
      facing(
        s,
        [
          [a[0] - m[0], a[1] - m[1]],
          [a[0] + m[0], a[1] + m[1]],
          [b[0] + n[0], b[1] + n[1]],
          [b[0] - n[0], b[1] - n[1]],
        ].map((p) => [...p, PARK + 0.09]),
        [0, 0, 1],
        "court",
        PAVE,
      );
    }
  for (const ring of CHIMNEYS) {
    const m = [0, 1].map((i) => ring.reduce((n, p) => n + p[i] / ring.length, 0));
    level(
      s,
      smooth(
        range(8).map((k) => [
          m[0] + Math.cos((k / 4) * Math.PI) * (k % 2 ? 7.4 : 8.6),
          m[1] + Math.sin((k / 4) * Math.PI) * (k % 2 ? 7 : 6),
        ]),
        4,
      ),
      PARK + 0.12,
      "court",
      PAVE,
    );
  }
  upright(s, [west(20.5, -47.5), [-861, 42], [-849, 51]], PARK - 9, PARK, "ashlar", RAW);
  upright(
    s,
    [
      [-748, 116],
      [-757, 127],
      [-769.8, 152.2],
    ],
    PARK - 12,
    PARK,
    "ashlar",
    RAW,
  );
  for (const [n, ring] of [...BEDS, ...ROOF_BEDS].entries()) {
    body(s, ring, PARK, PARK + 0.5, n % 3 ? "boards" : "court", n % 3 ? RUST : PAVE, { top: ["grass", undefined] });
    const [a, b, c, d] = ring,
      many = fine ? 13 : 5;
    for (const k of range(many)) {
      const t = (k + 0.5) / many,
        q = 0.5 + 0.26 * Math.sin(k * 2.4 + n),
        mix = (p, o, f) => p.map((v, i) => v + (o[i] - v) * f);
      shrub(
        s,
        [...mix(mix(a, b, t), mix(d, c, t), q), PARK + 0.45],
        0.34 + 0.24 * Math.abs(Math.sin(k * 5 + n)),
        n * 9 + k,
        fine,
      );
    }
  }
  for (const k of range(BENCH.length - 1))
    s.bar([...BENCH[k], PARK + 0.24], [...BENCH[k + 1], PARK + 0.24], 0.7, "boards", [0, 0, 1], 0.46, SEAT);
  for (const [k, ring] of CHIMNEYS.entries()) {
    const net1 = range(fine ? 9 : 2).map((r, _, l) =>
      [...ring, ring[0]].map(([x, y]) => [
        x,
        y,
        PARK - 0.3 + (31 * r) / (l.length - 1) + k * 0.6 * (r / (l.length - 1)),
      ]),
    );
    draped(s, net1, "mirror", undefined);
    level(s, ring, PARK + 30.4 + k * 0.6, "plaster", DARK);
    body(
      s,
      smooth(
        ring.filter((_, q) => q % 3 === 0),
        1,
      ).map(([x, y]) => {
        const m = ring.reduce((a, p) => [a[0] + p[0] / ring.length, a[1] + p[1] / ring.length], [0, 0]);
        return [m[0] + (x - m[0]) * 1.12, m[1] + (y - m[1]) * 1.25];
      }),
      PARK,
      PARK + 0.4,
      "court",
      PAVE,
    );
  }
  /** Between the curtain and the great box: glass, floors and columns in the shade. */
  const inner = [along(-1.5, -7.2), along(-21.5, -8.4)];
  upright(s, inner, LOW, PARK - 1.2, "curtain:7", undefined, { each: true });
  for (const [z, v] of [
    [50.1, -1],
    [57.2, 1.4],
    [62.4, -2],
  ])
    body(s, against([along(-1, -8), along(-21, -8.4), along(-21, v), along(-2, v)]), z - 0.4, z, "concrete", RAW, {
      under: ["concrete", RAW],
    });
  level(s, [along(-1.5, -7), west(-1, -11), west(-1, -2), along(-3, -3)], PARK - 1.2, "plaster", BRONZE, {
    under: true,
  });
  for (const u of [-4, -10, -16, -21])
    s.bar([...along(u, 1.2), LOW], [...along(u, 1.2), 50.3], 0.5, "metal", [1, 0, 0], 0.5, [0.16, 0.16, 0.16]);
  showcase(s, along, [-6.5, 8.4], [-5, 6.6], [60.4, 66.1], { tone: BRONZE, rim: 0.75, deep: 1.6 });
  showcase(s, along, [-21.5, -3.6], [-8, 8.8], [50.2, 57], { tone: BRONZE, rim: 0.85, deep: 2 });
  showcase(s, west, [-1.2, 20.5], [-47.5, 3], [58.1, PARK - 0.04], { tone: BRONZE, rim: 1, deep: 0.5 });
  if (fine)
    for (const [o, z, l] of [
      [-9, 61.6, 3.2],
      [-13.4, 63.2, 2.4],
      [-17, 61.2, 4],
      [-23, 62.6, 3],
      [-30, 61.8, 5],
    ]) {
      const p = [
        [o, z],
        [o - l, z],
        [o - l, z + 0.9],
        [o, z + 0.9],
      ].map(([q, h]) => [...west(20.54, q), h]);
      facing(s, p, [-0.694, -0.7198, 0], "curtain:7", undefined, [
        [0, 0, l, 1],
        [l, 0, l, 1],
        [l, 0.9, l, 1],
        [0, 0.9, l, 1],
      ]);
    }
  draped(
    s,
    range((fine ? 7 : 3) + 1).map((r) => {
      const t = r / (fine ? 7 : 3);
      return SKIRT(fine ? 0.9 : 2.4, t).map((p) => [...p, LOW - 0.6 + (58.4 - LOW + 0.6) * t]);
    }),
    "mesh",
    MESH,
  );
  /** The stair that comes down over the skirt in two flights. */
  for (const [a, b, z0, z1, o] of [
    [1.5, 9.5, 57.6, 52.2, 3.4],
    [9.5, 11.5, 52.2, 52.2, 3.4],
    [11.5, 21, 52.2, 45.6, 3.4],
  ])
    for (const [e, w, h, look, tone] of [
      [0, 1.9, 0.3, "concrete", [0.2, 0.19, 0.18]],
      [1, 0.12, 1.2, "bronze", BRONZE],
      [-1, 0.12, 1.2, "bronze", BRONZE],
    ])
      s.bar(
        [...west(a, o + e), z0 + (e ? 0.4 : 0)],
        [...west(b, o + e), z1 + (e ? 0.4 : 0)],
        w,
        look,
        [0, 0, 1],
        h,
        tone,
      );
  /** The lift: glass to the river, mesh to the park, and two thin roofs of glass held by it. */
  const shaft = against(LIFT),
    half = (on) =>
      shaft
        .map((p, k) => [p, shaft[(k + 1) % shaft.length]])
        .filter(
          ([p, q]) =>
            ((p[0] + q[0]) / 2 - along(-9, -4.6)[0]) * -S + ((p[1] + q[1]) / 2 - along(-9, -4.6)[1]) * C > 0 === on,
        );
  for (const pair of half(true)) upright(s, pair, LOW, 73.2, "curtain:7", undefined, { each: true });
  for (const pair of half(false)) upright(s, pair, LOW, 73.6, "mesh", MESH);
  level(s, shaft, 73.2, "bronze", BRONZE);
  for (const [z, ring] of [
    [
      71.3,
      [
        [-1.5, -14],
        [-21, -12],
        [-20, -3.5],
        [-3, -4],
      ],
    ],
    [
      70,
      [
        [-12, -5],
        [-22.5, -7],
        [-23, 3.5],
        [-11, 3],
      ],
    ],
  ]) {
    const p = ring.map(([u, v], k) => [...along(u, v), z + (k > 1 ? 0.5 : 0)]);
    facing(
      s,
      p,
      [0, 0, 1],
      3,
      undefined,
      [
        [0, 0, 9, 3],
        [9, 0, 9, 3],
        [9, 2, 9, 3],
        [0, 2, 9, 3],
      ],
      "glass",
    );
    for (const k of range(4)) s.bar(p[k], p[(k + 1) % 4], 0.14, "steel", [0, 0, 1], 0.2, [0.3, 0.31, 0.31]);
    if (fine)
      for (const t of [0.25, 0.5, 0.75])
        s.bar(
          p[0].map((v, i) => v + (p[1][i] - v) * t),
          p[3].map((v, i) => v + (p[2][i] - v) * t),
          0.09,
          "steel",
          [0, 0, 1],
          0.16,
          [0.3, 0.31, 0.31],
        );
  }
  for (const [u, v] of [
    [-2.4, -13],
    [-20, -11],
  ])
    s.bar([...along(u, v), PARK], [...along(u, v), 71.4], 0.22, "steel", [1, 0, 0], 0.22, [0.3, 0.31, 0.31]);
  body(s, SCREEN, PARK, PARK + 3.3, "mesh", [0.16, 0.12, 0.09]);
  body(s, HUT, PARK, PARK + 2.7, "bronze", BRONZE);
  {
    const p = [
        [-1.2, -48.4],
        [7, -46.4],
        [5.4, -40.4],
        [-2.8, -42.4],
      ].map(([u, v], k) => along(u, v).concat(PARK + (k < 2 ? 2.9 : 4.1))),
      low = p.map(([x, y, z]) => [x, y, z - 0.25]);
    facing(s, p, [0, 0, 1], "bronze", BRONZE);
    facing(s, low, [0, 0, -1], "boards", SEAT);
    for (const k of range(4)) {
      const j = (k + 1) % 4;
      facing(s, [low[k], low[j], p[j], p[k]], [p[j][1] - p[k][1], p[k][0] - p[j][0], 0], "bronze", BRONZE);
    }
  }
  for (const line of [RAIL, WEST_RAIL, EAST_RAIL]) clear(s, line, PARK, 1.1, fine);
};
