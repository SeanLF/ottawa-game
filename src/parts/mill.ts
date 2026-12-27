// @ts-nocheck
/**
 * The paper mill beside the Museum of History, in two states.
 * mill: the plant that stands today at 20 Laurier Street (Kruger Products), once of E. B. Eddy: long halls behind a red front with a blue and green band, grey sheet metal, old buff brick towards the river, a silo and the tall chimney. Rings from OpenStreetMap, every height from the laser scan (HRDEM, Natural Resources Canada), looks after photos by Oaktree b and Andrijko Z. (Wikimedia Commons).
 * sulphite: the sulphite department of the E. B. Eddy works that stood against the digester tower and went with the rest after 1972: after a photo of 1910 (Archives Le Droit, public domain). Its sizes are measured on that photo against the tower. It is as deep as the paths of today leave room.
 */
import { frameOf, pen, sidesOf } from "./classic.ts";
import { letters } from "./extras.ts";
import { lathe } from "./old.ts";
import { word } from "./word.ts";

const west = (ring) => ring.map(([x, y]) => [x - 0.5, y]),
  FOOT = 44,
  FRAME = [0.05, 0.055, 0.06];
const RED = [0.36, 0.105, 0.06],
  SAND = [0.46, 0.4, 0.32],
  BLUE = [0.035, 0.11, 0.3],
  GREEN = [0.03, 0.22, 0.17],
  SHEET = [0.38, 0.39, 0.4],
  BUFF = [0.47, 0.385, 0.255],
  PALE = [0.6, 0.59, 0.56],
  ROOF = [0.4, 0.395, 0.385],
  CHALK = [0.5, 0.49, 0.45];
const HALL = west([
  [-1027.68, 643.03],
  [-1016.75, 726.69],
  [-1007, 802.45],
  [-1053.31, 808.36],
  [-1071.47, 668.92],
  [-1066.64, 647.79],
]);
const OLD = west([
  [-1016.75, 726.69],
  [-972.25, 721.69],
  [-960.31, 720.19],
  [-950, 718.9],
  [-950, 795.2],
  [-953.26, 795.64],
  [-1007, 802.45],
]);
/** The other bodies: ring, height of the roof, look and tone of the walls, and the rows of small windows as [height, how far apart]. */
const BODIES = [
  {
    ring: [
      [-1083.97, 670.2],
      [-1085.93, 656.41],
      [-1088.67, 637.31],
      [-1068.33, 635.07],
      [-1066.64, 647.79],
      [-1071.47, 668.92],
    ],
    top: 60.9,
    look: "brick",
    tone: RED,
    rows: [[55.4, 5.2]],
  },
  {
    ring: [
      [-972.25, 721.69],
      [-973.83, 709.05],
      [-961.89, 707.56],
      [-960.31, 720.19],
    ],
    top: 66.4,
    look: "brick",
    tone: BUFF,
    rows: [
      [53.5, 3.6],
      [57.5, 3.6],
      [61.5, 3.6],
    ],
  },
  {
    ring: [
      [-950, 718.9],
      [-911.44, 713.87],
      [-907.3, 742.16],
      [-906.5, 747],
      [-950, 747],
    ],
    top: 69.6,
    look: "metal",
    tone: SHEET,
    rows: [[50.2, 6]],
  },
  {
    ring: [
      [-950, 747],
      [-906.5, 747],
      [-908, 763],
      [-912.3, 790],
      [-950, 790],
    ],
    top: 65.2,
    look: "plaster",
    tone: [0.4, 0.085, 0.055],
    rows: [[61.2, 6.5]],
  },
  {
    ring: [
      [-950, 790],
      [-912.1, 790.02],
      [-911, 800.6],
      [-921.5, 801.9],
      [-920.6, 811.7],
      [-948.73, 814.99],
      [-951, 795],
    ],
    top: 73.7,
    look: "metal",
    tone: [0.44, 0.45, 0.45],
    rows: [[50.4, 7]],
    crown: PALE,
  },
  {
    ring: [
      [-921.5, 801.9],
      [-911, 800.6],
      [-909.99, 810.44],
      [-920.6, 811.7],
    ],
    top: 68.5,
    look: "plaster",
    tone: BUFF,
    rows: [],
  },
  {
    ring: [
      [-908, 763],
      [-896.18, 763.7],
      [-892.93, 763.42],
      [-891.3, 782.47],
      [-901.71, 789.02],
      [-912.1, 790.02],
    ],
    top: 59.2,
    look: "brick",
    tone: BUFF,
    rows: [
      [49.4, 5.6],
      [53.6, 5.6],
    ],
  },
  {
    ring: [
      [-891.3, 782.47],
      [-876.93, 774.54],
      [-867.84, 789.8],
      [-893.41, 804.12],
      [-901.71, 789.02],
    ],
    top: 55.4,
    look: "brick",
    tone: BUFF,
    rows: [
      [47.6, 3.1],
      [51.7, 3.1],
    ],
  },
  {
    ring: [
      [-907.3, 742.16],
      [-888.43, 739.58],
      [-888.69, 713.12],
      [-879.56, 713.16],
      [-879.69, 751.64],
      [-894.39, 753.12],
      [-906.5, 752.6],
    ],
    top: 52,
    look: "brick",
    tone: BUFF,
    rows: [[48.2, 4.2]],
  },
].map((b) => ({ ...b, ring: west(b.ring) }));
/** Air plants on the hall's roof, each with its middle and half its sides, as the scan has them. */
const PLANTS = [
  [-1032, 760, 4, 8],
  [-1017, 744, 4, 6],
  [-1035.5, 726, 4.5, 9],
  [-1039.5, 699.5, 3.5, 8.5],
  [-1043.5, 667.5, 4.5, 7.5],
];
const VENTS = [
  [-985, 748, 65.1, 0.9],
  [-976, 735, 65.1, 1.1],
  [-962, 741, 65.1, 1.2],
  [-940, 731, 69.6, 1.1],
  [-926, 726, 69.6, 0.9],
  [-934, 772, 65.2, 0.8],
  [-968, 778, 65.1, 0.7],
  [-994, 770, 65.1, 0.7],
];
/** Where vapour comes out: place, height and size. */
export const VAPOUR = [
  [-976, 735, 67.6, 1.1],
  [-962, 741, 67.8, 1.3],
  [-940, 731, 72.1, 1.2],
  [-934, 772, 67.3, 0.8],
  [-908.4, 793.2, 100, 0.8],
];
export const mill = (s, _x, _y, detail) => {
  const d = pen(s, frameOf(0, [0, 0])),
    sides = detail ? 28 : 12;
  const box = ([x, y, z], [a, b, high], look, tone, turn = 7.4) => {
    const f = frameOf(turn, [x, y]),
      ring = [
        [-a, -b],
        [a, -b],
        [a, b],
        [-a, b],
      ].map((p) => f.place(p).slice(0, 2));
    sidesOf(ring).forEach((w) => d.plate(w, 0, w.long, z, z + high, 0, look, tone));
    d.lid(ring, z + high, "flat", ROOF);
  };
  const window = (w, u, z, wide, high) =>
    d.plate(w, u - wide / 2, u + wide / 2, z, z + high, 0.03, "pane:1", FRAME, true);
  const row = (w, z, every, wide = 1.5, high = 1.6, from = 0, to = w.long) => {
    const n = Math.floor((to - from - 1.6) / every);
    for (let k = 0; k < n; k += 1) window(w, (from + to) / 2 + (k - (n - 1) / 2) * every, z, wide, high);
  };
  const parapet = (w, z, tone) =>
    d.block(w, 0, w.long, z - 0.02, z + 0.4, -0.35, 0.05, "plaster", tone, { top: true, sides: false, under: true });
  for (const { ring, top, look, tone, rows, crown } of BODIES) {
    sidesOf(ring).forEach((w) => {
      d.plate(w, 0, w.long, FOOT, top, 0, look, tone);
      parapet(w, top, crown ?? SAND);
      if (crown) d.plate(w, 0, w.long, top - 2.2, top, 0.05, "metal", crown);
      for (const [z, every] of rows) row(w, z, every);
    });
    d.lid(ring, top, "flat", ROOF);
  }
  /** The hall on Laurier Street. */
  const TOP = 66.8,
    hall = sidesOf(HALL),
    front = hall[3],
    back = hall[2];
  d.lid(HALL, TOP, "flat", ROOF);
  hall.forEach((w, k) => {
    d.plate(w, 0, w.long, FOOT, TOP, 0, k === 2 ? "metal" : "brick", k === 2 ? SHEET : k === 3 || k === 4 ? RED : BUFF);
    if (k !== 3) parapet(w, TOP, SAND);
  });
  const DOCK = 36,
    bay = 6.7,
    bays = Math.floor(front.long / bay),
    step = front.long / bays;
  d.plate(front, 0, front.long, TOP - 1.7, TOP, 0.06, "plaster", SAND);
  parapet(front, TOP, SAND);
  for (let k = 0; k < bays; k += 1) {
    d.plate(
      front,
      k * step + 0.05,
      (k + 1) * step - 0.05,
      TOP - 3.9,
      TOP - 1.7,
      0.1,
      "metal",
      k * step < 47 ? BLUE : GREEN,
    );
    if (detail) d.plate(front, k * step - 0.05, k * step + 0.05, 52, TOP, 0.12, "plaster", FRAME);
    if (k * step > DOCK && k % 2 === 0) window(front, (k + 0.5) * step, 57.6, 2.6, 1.3);
  }
  d.plate(front, 1.6, DOCK, 50.6, 57.4, 0.03, "plaster", [0.05, 0.045, 0.04]);
  for (let k = 0; k < 5; k += 1) {
    const u = 5 + k * 7;
    d.plate(front, u - 1.7, u + 1.7, 51.6, 55.6, 0.06, "metal", PALE);
    if (detail) d.block(front, u + 3.3, u + 3.7, 50.6, 57.4, 0, 0.32, "brick", RED);
  }
  d.block(front, 1.2, DOCK + 0.4, 57.4, 57.8, 0, 0.35, "plaster", SAND, { top: true, under: true });
  const face = (Math.atan2(front.n[1], front.n[0]) * 180) / Math.PI,
    at = (u) => [front.a[0] + front.way[0] * u, front.a[1] + front.way[1] * u];
  for (const [text, high, u, z] of [["Kruger", 2.3, 9.5, 59.9], ...(detail ? [["Produits", 0.95, 7.6, 58.3]] : [])])
    letters(
      s,
      { at: at(u), face, from: z, out: 0.12, look: "plaster", tone: [0.8, 0.8, 0.78] },
      word(text, high),
      detail,
    );
  d.plate(back, back.long - 11, back.long - 2.5, TOP - 5, TOP - 2.4, 0.06, "slats", [0.24, 0.25, 0.26]);
  d.plate(back, back.long - 15, back.long - 6.4, 47.5, 52.4, 0.05, "metal", [0.25, 0.26, 0.27]);
  d.block(back, back.long - 16.5, back.long - 4.8, 52.6, 53, 0, 2.6, "plaster", PALE, { top: true, under: true });
  d.block(back, back.long - 25, back.long - 16.5, 56.2, 56.6, 0, 2, "plaster", PALE, { top: true, under: true });
  d.plate(back, back.long - 21, back.long - 17.6, 56.6, 61, 0.05, "plaster", [0.4, 0.47, 0.55]);
  for (const u of [5, 14, 19]) window(back, u, 51.4, 1.1, 1.5);
  /** The old mill in buff brick, four rows of small windows. */
  const old = sidesOf(OLD);
  old.forEach((w, k) => {
    d.plate(w, 0, w.long, FOOT, 65.1, 0, "brick", BUFF);
    parapet(w, 65.1, SAND);
    if (k !== 3 && k !== 6) for (const z of [49.6, 53.4, 57.2, 61]) row(w, z, 3.9, 1.2, 1.7);
  });
  d.lid(OLD, 65.1, "flat", ROOF);
  for (const [x, y, a, b] of PLANTS) box([x, y, TOP], [a, b, 3.6], "metal", SAND);
  for (const [x, y, z, r] of VENTS)
    lathe(
      s,
      [x, y],
      [
        [r, z],
        [r, z + 2.4],
        [r * 0.8, z + 2.4],
        [r * 0.8, z + 1.9],
        [0, z + 1.9],
      ],
      detail ? 14 : 5,
      0,
      "metal",
      PALE,
    );
  if (detail) {
    for (const [x, y, a, b, h] of [
      [-1000, 785, 2.4, 1.6, 1.8],
      [-990, 757, 1.6, 3, 1.5],
      [-958, 765, 2, 2, 2.2],
      [-944, 756, 1.4, 4, 1.3],
      [-930, 738, 3, 2, 2],
    ])
      box([x, y, y < 745 ? 69.6 : 65.1], [a, b, h], "metal", PALE);
    s.bar([-1004, 764, 66], [-960, 758.5, 66], 0.55, "steel", [0, 0, 1], 0.55, SHEET);
    s.bar([-955, 782, 66.2], [-955, 750, 66.2], 0.45, "steel", [0, 0, 1], 0.45, SHEET);
  }
  lathe(
    s,
    [-900.2, 757.6],
    [
      [6.2, FOOT],
      [6.2, 50],
      [6.45, 50],
      [6.45, 67.6],
      [6.6, 67.6],
      [6.6, 68.2],
      [0, 68.8],
    ],
    sides,
    0,
    "concrete",
    [0.4, 0.4, 0.38],
  );
  lathe(
    s,
    [-908.4, 793.2],
    [
      [3.35, FOOT],
      [2.55, 90.6],
    ],
    sides,
    0,
    "concrete",
    CHALK,
  );
  lathe(
    s,
    [-908.4, 793.2],
    [
      [2.56, 90.6],
      [2.42, 99.3],
      [2.62, 99.4],
      [2.62, 100],
      [2, 100],
      [2, 97],
    ],
    sides,
    0,
    "concrete",
    [0.62, 0.61, 0.58],
  );
  if (detail) for (const e of [-0.22, 0.22]) s.bar([-905.1, 793.2 + e, 56], [-905.95, 793.2 + e, 99.6], 0.05, "steel");
};

const TOWER = [-887.4, 844.9],
  EAST = -30.8,
  GROUND = 46.9,
  HEAD = 78,
  SOOT = [0.2, 0.135, 0.1],
  CREAM = [0.5, 0.435, 0.33],
  RUST = [0.2, 0.105, 0.065];
const place = frameOf(EAST, TOWER).place,
  spot = (u, v) =>
    place([u, v])
      .slice(0, 2)
      .map((q) => +q.toFixed(2));
const HOUSE = [
    [7.2, -1.2],
    [21.4, -1.2],
    [21.4, 9.6],
    [7.2, 9.6],
  ].map(([u, v]) => spot(u, v)),
  STACKS = [
    { at: spot(-10.6, -1), high: 37, r: 1.9 },
    { at: spot(27.5, 4), high: 24, r: 1.5 },
  ];
/** People meet its walls and its two chimneys. */
export const SULPHITE_WALLS = [
  HOUSE,
  ...STACKS.map(({ at: [x, y], r }) =>
    Array.from({ length: 8 }, (_, k) => [
      +(x + r * Math.cos((k * Math.PI) / 4)).toFixed(2),
      +(y + r * Math.sin((k * Math.PI) / 4)).toFixed(2),
    ]),
  ),
];
export const SULPHITE_SMOKE = STACKS.map(({ at: [x, y], high }) => [x, y, GROUND + high, 0.7]);
export const sulphite = (s, _x, _y, detail) => {
  const d = pen(s, frameOf(0, [0, 0])),
    walls = sidesOf(HOUSE),
    top = GROUND + 7.6,
    sides = detail ? 24 : 10;
  const [south, east, north] = walls,
    pane = (w, u, z, wide, high) => {
      d.plate(w, u - wide / 2, u + wide / 2, z, z + high, 0.03, "pane:1", [0.13, 0.09, 0.06], true);
      if (detail) {
        d.block(w, u - wide / 2 - 0.12, u + wide / 2 + 0.12, z - 0.18, z, 0, 0.1, "plaster", CREAM, { top: true });
        for (let k = 1; k < 4; k += 1)
          d.plate(
            w,
            u - wide / 2 + (k * wide) / 4 - 0.025,
            u - wide / 2 + (k * wide) / 4 + 0.025,
            z,
            z + high,
            0.05,
            "plaster",
            [0.13, 0.09, 0.06],
          );
      }
    };
  walls.forEach((w) => {
    d.plate(w, 0, w.long, 44.5, top, 0, "brick", CREAM);
    d.block(w, 0, w.long, top - 0.35, top + 0.35, -0.3, 0.14, "brick", [0.4, 0.33, 0.24], {
      top: true,
      sides: false,
      under: true,
    });
  });
  d.lid(HOUSE, top, "flat", [0.12, 0.115, 0.11]);
  pane(north, 10.6, GROUND + 1.1, 1.3, 2.5);
  pane(east, 3, GROUND + 1.1, 1.3, 2.5);
  pane(east, 7.6, GROUND + 1.1, 1.3, 2.5);
  for (const u of [3, 7, 11]) pane(south, u, GROUND + 1.3, 1.3, 2.5);
  d.plate(north, 2.6, 3.9, GROUND - 0.2, GROUND + 3, 0.04, "boards", [0.1, 0.065, 0.04]);
  /** The painted name, as it was read from the road. */
  const face = (Math.atan2(north.n[1], north.n[0]) * 180) / Math.PI,
    at = (u) => [north.a[0] + north.way[0] * u, north.a[1] + north.way[1] * u];
  for (const [text, high, u, up] of [
    ["THE", 0.42, 7.1, 6.35],
    ["E.B.EDDY Co.", 0.92, 7.1, 5.1],
    ["LIMITED", 0.26, 4.5, 4.66],
    ["SULPHITE DEPT.", 0.62, 7.1, 3.8],
    ["1909", 0.36, 7.1, 3.25],
  ].slice(0, detail ? 5 : 2))
    letters(
      s,
      { at: at(u), face, from: GROUND + up, out: 0.02, look: "plaster", tone: [0.035, 0.03, 0.03] },
      word(text, high),
      false,
    );
  /** On the roof the blow tank, its vents and a stove pipe. */
  const roof = (u, v) => spot(u, v),
    pot = (u, v, r, high, tone = RUST) =>
      lathe(
        s,
        roof(u, v),
        [
          [r, top],
          [r, top + high],
          [r * 1.12, top + high],
          [r * 1.12, top + high + 0.15],
          [0, top + high + 0.3],
        ],
        sides,
        0,
        "metal",
        tone,
      );
  pot(12, 3.4, 1.55, 3.9);
  pot(16.6, 5, 0.42, 1.8);
  pot(18, 4.2, 0.5, 1.5);
  pot(9, 2, 0.3, 5.6, [0.06, 0.06, 0.065]);
  if (detail) {
    pot(15, 2.2, 0.36, 1.3);
    pot(9.8, 6.2, 0.45, 1.1);
  }
  /** The covered gallery that brought the chips, on posts. */
  const [g0, g1] = [spot(21.4, 5), spot(27.4, 9.4)],
    dir = Math.atan2(g1[1] - g0[1], g1[0] - g0[0]),
    side = [-Math.sin(dir), Math.cos(dir)],
    wing = (p, e, z) => [p[0] + side[0] * e, p[1] + side[1] * e, z],
    z0 = GROUND + 5.6,
    z1 = GROUND + 2.6;
  for (const e of [-1, 1])
    d.face(
      [wing(g0, e, z0 - 1.9), wing(g1, e, z1 - 1.9), wing(g1, e, z1), wing(g0, e, z0)],
      [side[0] * e, side[1] * e, 0],
      "boards",
      RUST,
    );
  d.face([wing(g0, -1.2, z0), wing(g1, -1.2, z1), wing(g1, 1.2, z1), wing(g0, 1.2, z0)], [0, 0, 1], "boards", SOOT);
  d.face(
    [wing(g1, -1, z1 - 1.9), wing(g1, 1, z1 - 1.9), wing(g1, 1, z1), wing(g1, -1, z1)],
    [Math.cos(dir), Math.sin(dir), 0],
    "boards",
    RUST,
  );
  d.face(
    [wing(g0, -1, z0 - 1.9), wing(g1, -1, z1 - 1.9), wing(g1, 1, z1 - 1.9), wing(g0, 1, z0 - 1.9)],
    [0, 0, -1],
    "boards",
    SOOT,
  );
  for (const {
    at: [x, y],
    high,
    r,
  } of STACKS) {
    lathe(
      s,
      [x, y],
      [
        [r * 1.35, 44.5],
        [r * 1.35, GROUND + 1.6],
        [r * 1.05, GROUND + 2],
      ],
      sides,
      0,
      "brick",
      CREAM,
    );
    lathe(
      s,
      [x, y],
      [
        [r, GROUND + 1.6],
        [r * 0.74, GROUND + high - 1],
        [r * 0.9, GROUND + high - 0.8],
        [r * 0.9, GROUND + high],
        [r * 0.6, GROUND + high],
        [r * 0.6, GROUND + high - 2],
      ],
      sides,
      0,
      "brick",
      high > 30 ? CREAM : SOOT,
    );
  }
  /** The water tank that stood on the digester tower. */
  const [tx, ty] = spot(0.6, 0);
  lathe(
    s,
    [tx, ty],
    [
      [2.6, HEAD - 0.4],
      [2.6, HEAD + 0.5],
      [1.75, HEAD + 0.5],
      [1.75, HEAD + 3.9],
      [1.95, HEAD + 3.9],
      [0.2, HEAD + 5],
    ],
    sides,
    0,
    "boards",
    RUST,
  );
  if (detail)
    for (let k = 0; k < 10; k += 1) {
      const t = (k * Math.PI) / 5;
      s.bar(
        [tx + 2.5 * Math.cos(t), ty + 2.5 * Math.sin(t), HEAD + 0.5],
        [tx + 2.5 * Math.cos(t), ty + 2.5 * Math.sin(t), HEAD + 1.5],
        0.06,
        "steel",
      );
      s.bar(
        [tx + 2.5 * Math.cos(t), ty + 2.5 * Math.sin(t), HEAD + 1.5],
        [tx + 2.5 * Math.cos(t + Math.PI / 5), ty + 2.5 * Math.sin(t + Math.PI / 5), HEAD + 1.5],
        0.06,
        "steel",
      );
    }
};
