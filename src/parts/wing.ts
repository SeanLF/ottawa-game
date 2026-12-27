// @ts-nocheck
/**
 * The curatorial wing of the National Gallery of Canada (Moshe Safdie, 1988): slabs of pale pink granite with few windows to the south, bands of north light at the back, a lower house with the loading docks behind it, and a glass bridge to the Gallery one storey up. Under the bridge the path from Sussex Drive goes through to the lawn and Kiweki Point.
 * Outlines, heights and the storey of the bridge from OpenStreetMap; shapes after photos by Jeangagnon (Wikimedia Commons, CC BY-SA 4.0). Where single windows sit is a guess.
 */
import { frameOf, pen, sidesOf } from "./classic.ts";

const BASE = 61.4,
  TOP = 77.4,
  UNDER = 65.3,
  LOW = 61.7;
const HOUSE = [
  [-231.96, 1029.58],
  [-226.42, 1032.7],
  [-222.96, 1034.71],
  [-176.63, 1062.2],
  [-188.12, 1080.18],
  [-232.1, 1053.58],
  [-234.79, 1054.22],
  [-281.66, 1065.41],
  [-288.15, 1066.87],
  [-289.88, 1060.08],
  [-278.52, 1040.99],
];
const DOCKS = [
  [-188.12, 1080.18],
  [-193.96, 1089.88],
  [-229.6, 1068.26],
  [-240.67, 1070.94],
  [-241.83, 1072.78],
  [-243.75, 1071.62],
  [-254.91, 1074.59],
  [-261.7, 1070.51],
  [-270.53, 1072.72],
  [-282.49, 1065.61],
  [-234.79, 1054.22],
  [-232.1, 1053.58],
];
const BRIDGE = [
    [-226.42, 1032.7],
    [-220.46, 1022.82],
    [-217.12, 1024.86],
    [-222.96, 1034.71],
  ],
  LANTERN = [
    [-234.79, 1054.22],
    [-237.86, 1052.58],
    [-238.84, 1049.04],
    [-236.95, 1046.15],
    [-233.89, 1045.32],
    [-230.75, 1047.38],
    [-229.96, 1050.12],
    [-232.1, 1053.58],
  ];
const TRIM = [0.4, 0.345, 0.305],
  METAL = [0.3, 0.31, 0.32],
  FRAME = [0.07, 0.075, 0.08],
  WHITE = [0.62, 0.61, 0.58],
  ROOF = [0.42, 0.41, 0.39];
export const wing = (s, _x, _y, detail) => {
  const d = pen(s, frameOf(0, [0, 0])),
    house = sidesOf(HOUSE),
    docks = sidesOf(DOCKS);
  const window = (w, u, z, wide, high, look = "pane:1") => {
    d.plate(w, u - wide / 2, u + wide / 2, z, z + high, 0.03, look, FRAME, true);
    if (detail)
      d.block(w, u - wide / 2 - 0.06, u + wide / 2 + 0.06, z - 0.1, z, 0, 0.09, "plaster", TRIM, { top: true });
  };
  const slits = (w, mid, z, many, high) => {
    for (let k = 0; k < many; k += 1)
      d.plate(
        w,
        mid + (k - (many - 1) / 2) * 0.78 - 0.2,
        mid + (k - (many - 1) / 2) * 0.78 + 0.2,
        z,
        z + high,
        0.03,
        "pane:1",
        FRAME,
        true,
      );
  };
  const row = (w, z, size, every) => {
    const n = Math.floor((w.long - 2) / every);
    for (let k = 0; k < n; k += 1) window(w, w.long / 2 + (k - (n - 1) / 2) * every, z, size, size);
  };
  /** A band of north light: panes side by side under a white strip. */
  const band = (w, z, high) => {
    const from = 1.4,
      to = w.long - 1.4,
      n = Math.max(1, Math.round((to - from) / (detail ? 1.9 : 5.7))),
      each = (to - from) / n;
    if (to < from + 1) return;
    d.plate(w, from - 0.1, to + 0.1, z - 0.75, z, 0.05, "plaster", WHITE);
    for (let k = 0; k < n; k += 1)
      d.plate(w, from + k * each, from + (k + 1) * each, z, z + high, 0.04, "pane:1", FRAME, true);
    if (detail) d.block(w, from - 0.1, to + 0.1, z + high, z + high + 0.12, 0, 0.12, "plaster", METAL, { under: true });
  };
  house.forEach((w, k) => {
    d.plate(w, 0, w.long, BASE - 7, TOP, 0, "granite");
    if (k === 1) return;
    if (w.long > 10)
      d.block(w, 0, w.long, TOP - 0.02, TOP + 0.42, -0.4, 0.06, "plaster", TRIM, {
        top: true,
        sides: false,
        under: true,
      });
    if (k === 10) {
      row(w, 73.7, 1.5, 4.9);
      slits(w, w.long - 5, 62.7, 6, 3.1);
      slits(w, w.long - 14, 66.6, 5, 2.6);
    }
    if (k === 0) slits(w, w.long / 2, 62.6, 5, 3.1);
    if (k === 2) {
      row(w, 73.7, 1.5, 4.9);
      for (const u of [7, 19, 31, 43]) slits(w, u, 62.7, 5, 2.7);
      row(w, 68.9, 1.2, 9.8);
    }
    if (k === 3) {
      row(w, 73.7, 1.5, 4.9);
      slits(w, w.long / 2, 62.7, 5, 2.7);
    }
    if (k === 4 || k === 6) for (const z of [64.6, 68.4, 72.2]) band(w, z + 0.4, 2.0);
    if (k === 8 || k === 9) row(w, 73.7, 1.5, 4.9);
  });
  d.lid(HOUSE, TOP, "flat", ROOF);
  d.lid(DOCKS, LOW, "flat", ROOF);
  docks.forEach((w, k) => {
    if (k > 8) return;
    d.plate(w, 0, w.long, 52.5, LOW + 0.3, 0, "granite");
    d.block(w, 0, w.long, LOW + 0.3, LOW + 0.5, -0.3, 0.05, "plaster", TRIM, { top: true, sides: false, under: true });
    if (k !== 1) return;
    for (const [q, u] of [22, 28.5, 35].entries()) {
      const z = 58.6 - q * 0.55;
      d.plate(w, u - 1.6, u + 1.6, z - 1.8, z + 2.2, 0.04, "metal", WHITE);
      if (detail) {
        d.block(w, u - 1.9, u + 1.9, z + 2.2, z + 2.6, 0, 0.55, "plaster", FRAME, { top: true, under: true });
        for (const e of [-1.75, 1.75])
          d.block(w, u + e - 0.15, u + e + 0.15, z - 1.8, z + 2.2, 0, 0.45, "plaster", FRAME);
        d.plate(w, u - 3.4, u - 2.3, z - 0.6, z + 1.2, 0.04, "slats", METAL);
      }
    }
  });
  /** The lantern over the bend: eight panes that lean in to a small flat top. */
  const mid = LANTERN.reduce((m, p) => [m[0] + p[0] / 8, m[1] + p[1] / 8], [0, 0]),
    small = LANTERN.map(([x, y]) => [mid[0] + (x - mid[0]) * 0.45, mid[1] + (y - mid[1]) * 0.45]),
    side = (ring, k) => [ring[k], ring[(k + 1) % 8]];
  LANTERN.forEach((_, k) => {
    const [a, b] = side(LANTERN, k),
      [p, q] = side(small, k),
      z0 = TOP + 0.5,
      z1 = TOP + 3.4,
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = [(b[1] - a[1]) / l, (a[0] - b[0]) / l];
    s.put(
      "glass",
      [
        [...a, z0],
        [...b, z0],
        [...q, z1],
        [...p, z1],
      ],
      [n[0] * 0.75, n[1] * 0.75, 0.66],
      [
        [0, 0, l, -3.6],
        [l, 0, l, -3.6],
        [l * 0.72, 3.6, l, -3.6],
        [l * 0.28, 3.6, l, -3.6],
      ],
      2,
    );
    if (detail) {
      s.bar([...a, z0], [...p, z1], 0.12, "steel");
      s.bar([...p, z1], [...q, z1], 0.12, "steel");
    }
    s.bar([...a, TOP], [...b, TOP], 0.3, "plaster", [0, 0, 1], 1.0, TRIM);
  });
  d.lid(small, TOP + 3.42, "plaster", METAL);
  /** The glass bridge, open below. */
  const [a, b, c, e] = BRIDGE,
    over = sidesOf(BRIDGE),
    high = TOP - 0.4;
  for (const [k, w] of over.entries()) {
    if (k % 2) continue;
    const p = (u, z) => [w.a[0] + w.way[0] * u, w.a[1] + w.way[1] * u, z];
    s.put(
      "glass",
      [p(0, UNDER + 0.5), p(w.long, UNDER + 0.5), p(w.long, high), p(0, high)],
      [...w.n, 0],
      [
        [0, 0, w.long, high - UNDER],
        [w.long, 0, w.long, high - UNDER],
        [w.long, high - UNDER, w.long, high - UNDER],
        [0, high - UNDER, w.long, high - UNDER],
      ],
      1,
    );
    d.block(w, 0, w.long, UNDER, UNDER + 0.55, -0.25, 0.06, "plaster", METAL, { top: true, under: true, sides: false });
    for (const z of [68.7, 72.0, 75.3, high]) s.bar(p(0, z), p(w.long, z), 0.14, "steel", [0, 0, 1], 0.22);
    if (detail)
      for (let u = 0; u <= 5; u += 1)
        s.bar(p((u * w.long) / 5, UNDER + 0.4), p((u * w.long) / 5, high), 0.12, "steel", [...w.n, 0]);
  }
  d.face(
    [a, b, c, e].map((q) => [...q, UNDER]),
    [0, 0, -1],
    "floor",
    [0.4, 0.29, 0.19],
  );
  for (const z of [UNDER + 0.42, 68.7, 72.0, 75.3]) d.lid(BRIDGE, z, "floor", [0.44, 0.4, 0.35]);
  /** Its roof is glass with a ridge along the middle. */
  const m0 = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2, TOP + 1.5],
    m1 = [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2, TOP + 1.5];
  for (const [q, r, w] of [
    [a, b, over[0]],
    [c, e, over[2]],
  ]) {
    const g = [w.n[0] * 0.7, w.n[1] * 0.7, 0.71],
      [t, v] = q === a ? [m1, m0] : [m0, m1];
    s.put(
      "glass",
      [[...q, high], [...r, high], v, t],
      g,
      [
        [0, 0, w.long, -2.8],
        [w.long, 0, w.long, -2.8],
        [w.long, 2.8, w.long, -2.8],
        [0, 2.8, w.long, -2.8],
      ],
      2,
    );
  }
  s.bar(m0, m1, 0.14, "steel");
  /** Setts on the ground below, as the path has them. */
  d.face(
    BRIDGE.map(([x, y], k) => [x, y, [61.36, 61.76, 61.76, 61.34][k]]),
    [0, 0, 1],
    "floor",
    [0.2, 0.19, 0.185],
  );
};
const flat = (p) => p.flat().map((v) => +v.toFixed(2)),
  [A, B, C, D] = BRIDGE,
  long = Math.hypot(C[0] - B[0], C[1] - B[1]),
  E = [(C[0] - B[0]) / long, (C[1] - B[1]) / long],
  F = [-E[1], E[0]];
const beside = ([x, y], e, f) => [x + E[0] * e + F[0] * f, y + E[1] * e + F[1] * f];
const run = (p, q, n) => [...p, ...n, BASE - 0.4, UNDER, ...q, ...n, BASE - 0.4, UNDER].map((v) => +v.toFixed(3));
/** The way under the bridge, in the form of src/through: its room, the strip where nobody meets a wall, and the walls at both ends of the room. */
export const THROUGH = [
  {
    ways: [1272556114],
    house: 68588666,
    kind: "house",
    whole: false,
    z: UNDER,
    floor: 61.7,
    room: [flat([A, B, C, D, A])],
    open: [
      flat([
        beside(A, -2.6, -0.35),
        beside(B, -2.6, 0.35),
        beside(C, 2.6, 0.35),
        beside(D, 2.6, -0.35),
        beside(A, -2.6, -0.35),
      ]),
    ],
    roof: { v: [], t: [] },
    walls: [
      run(
        B,
        C,
        F.map((v) => -v),
      ),
      run(D, A, F),
    ],
    posts: [],
    lamps: [],
  },
];
