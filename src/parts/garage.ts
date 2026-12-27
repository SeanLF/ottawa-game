// @ts-nocheck
/** The way down to the car park under City Hall, from Laurier Avenue: floor, walls with planted beds, portal, sign and barriers. Each station of the ramp is [x, y, floor, right wall, right edge, its ground, left wall, left edge, its ground]; the walls are metres to the side, heights are of the scan. */
import { letters } from "./extras.ts";
import { unit } from "./sheet.ts";
import { word } from "./word.ts";

export const BASE = 64;
const OPEN = [
    [387.4, 86.9, 68],
    [391.6, 79.3, 67.95],
    [394, 74.9, 67.75],
  ],
  DEEP = [
    [396.5, 70.4, 67.4, 3.4, 5, 68.1, 4.6, 6.8, 68.3],
    [400, 64, 66.3, 3.4, 5, 68.35, 4.7, 7.3, 68.7],
    [403.2, 60.2, 65.7, 3.9, 6, 68.45, 4.6, 7.4, 68.75],
    [406.5, 56.4, 65.0, 4.0, 6.9, 68.6, 4.6, 7.7, 68.75],
    [410.3, 53.8, 64.4, 4.0, 7.1, 68.7, 4.6, 7.7, 68.85],
  ];
const PALE = [0.4, 0.39, 0.36],
  DARK = [0.075, 0.075, 0.078],
  WHITE = [0.74, 0.74, 0.71],
  RED = [0.5, 0.03, 0.025],
  BLUE = [0.012, 0.07, 0.3],
  none = [0, 0, 1e6, 0];
export const garage = (s, fine) => {
  const way = [...OPEN, ...DEEP],
    left = way.map((p, k) => {
      const [a, b] = [way[Math.max(0, k - 1)], way[Math.min(way.length - 1, k + 1)]],
        d = unit([b[0] - a[0], b[1] - a[1], 0]);
      return [-d[1], d[0]];
    }),
    at = (k, off, z) => [way[k][0] + left[k][0] * off, way[k][1] + left[k][1] * off, z - BASE],
    first = OPEN.length,
    last = way.length - 1;
  const face = (p, look, tone, up) => {
    const [a, b, , d] = p,
      u = b.map((v, k) => v - a[k]),
      w = d.map((v, k) => v - a[k]),
      n = unit([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]),
      fine1 = n[0] * up[0] + n[1] * up[1] + n[2] * up[2] >= 0;
    s.put(
      "solid",
      fine1 ? p : [...p].reverse(),
      fine1 ? n : n.map((v) => -v),
      p.map(() => none),
      look,
      tone,
    );
  };
  for (let k = 0; k < last; k += 1) {
    const [r, l] = [k, k + 1].map((q) => [-(way[q][3] ?? 3.4) - 0.05, (way[q][6] ?? 3.6) + 0.05]);
    face(
      [
        at(k, r[0], way[k][2] + 0.07),
        at(k + 1, l[0], way[k + 1][2] + 0.07),
        at(k + 1, l[1], way[k + 1][2] + 0.07),
        at(k, r[1], way[k][2] + 0.07),
      ],
      "plaster",
      DARK,
      [0, 0, 1],
    );
    if (k < first) continue;
    for (const [e, wall, edge, ground] of [
      [-1, 3, 4, 5],
      [1, 6, 7, 8],
    ]) {
      const [a, b] = [way[k], way[k + 1]],
        top = (p) => p[ground] + 0.35,
        inward = [-left[k][0] * e, -left[k][1] * e, 0];
      face(
        [
          at(k, e * a[wall], a[2] - 1),
          at(k + 1, e * b[wall], b[2] - 1),
          at(k + 1, e * b[wall], top(b) + 0.35),
          at(k, e * a[wall], top(a) + 0.35),
        ],
        "plaster",
        PALE,
        inward,
      );
      s.bar(
        at(k, e * (a[wall] + 0.14), top(a) + 0.4),
        at(k + 1, e * (b[wall] + 0.14), top(b) + 0.4),
        0.42,
        "plaster",
        [0, 0, 1],
        0.14,
        WHITE,
      );
      face(
        [
          at(k, e * (a[wall] + 0.3), top(a)),
          at(k + 1, e * (b[wall] + 0.3), top(b)),
          at(k + 1, e * b[edge], b[ground] + 0.12),
          at(k, e * a[edge], a[ground] + 0.12),
        ],
        "grass",
        undefined,
        [0, 0, 1],
      );
      if (fine)
        s.bar(
          at(k, e * (a[wall] + 0.85), top(a) + 0.28),
          at(k + 1, e * (b[wall] + 0.85), top(b) + 0.28),
          0.8,
          "grass",
          [0, 0, 1],
          0.62,
          [0.05, 0.1, 0.03],
        );
    }
  }
  const p = way[last],
    n = left[last],
    out = [-n[1], n[0], 0],
    ahead = [n[1], -n[0]],
    q = (u, d, z) => [p[0] + n[0] * u + ahead[0] * d, p[1] + n[1] * u + ahead[1] * d, z - BASE],
    [r, l, floor, high] = [-p[3], p[6], p[2], 2.55],
    roof = 69.35,
    clear = floor + high;
  s.bar(
    q(r - 3.1, 1.3, (clear + roof) / 2),
    q(l + 3.1, 1.3, (clear + roof) / 2),
    2.9,
    "plaster",
    [0, 0, 1],
    roof - clear,
    PALE,
  );
  s.bar(q(r - 3.1, 1.2, roof + 0.1), q(l + 3.1, 1.2, roof + 0.1), 3.3, "plaster", [0, 0, 1], 0.2, WHITE);
  for (const [u, wide] of [
    [r - 1.35, 3.5],
    [l + 1.35, 3.5],
    [(r + l) / 2, 0.5],
  ])
    s.bar(q(u, 1.3, floor - 1), q(u, 1.3, clear + 0.05), wide, "plaster", [...ahead, 0], 2.88, PALE);
  face([q(r, 2.7, floor), q(l, 2.7, floor), q(l, 2.7, clear), q(r, 2.7, clear)], "curtain:2", undefined, out);
  face(
    [q(r, -0.1, floor + 0.07), q(l, -0.1, floor + 0.07), q(l, 2.7, floor + 0.07), q(r, 2.7, floor + 0.07)],
    "plaster",
    DARK,
    [0, 0, 1],
  );
  const turn = (Math.atan2(out[1], out[0]) * 180) / Math.PI,
    sign = (text, high1, u, z, tone, d = -0.22) =>
      letters(
        s,
        { at: q(u, d, 0).slice(0, 2), face: turn, from: z - BASE, tone, out: 0.02, look: "steel" },
        word(text, high1),
        false,
      );
  s.bar(q(l - 0.7, -0.19, clear + 0.95), q(r + 0.9, -0.19, clear + 0.95), 0.06, "steel", [0, 0, 1], 1.15, BLUE);
  s.bar(
    q(r + 0.35, -0.5, clear - 0.12),
    q(l - 0.35, -0.5, clear - 0.12),
    0.12,
    "steel",
    [0, 0, 1],
    0.2,
    [0.62, 0.43, 0.02],
  );
  if (!fine) return;
  sign("P", 0.82, l - 1.35, clear + 0.55, WHITE);
  sign("City Hall", 0.36, (r + l) / 2 - 0.4, clear + 1.0, WHITE);
  sign("Hôtel de ville", 0.36, (r + l) / 2 - 0.4, clear + 0.5, WHITE);
  sign("2.0 m", 0.13, (r + l) / 2, clear - 0.18, [0.02, 0.02, 0.02], -0.58);
  s.bar(q((r + l) / 2, -5.2, floor + 0.32), q((r + l) / 2, -1.2, floor + 0.05), 0.9, "plaster", [0, 0, 1], 0.24, PALE);
  for (const [e, lift] of [
    [-1, 0],
    [1, 1.25],
  ]) {
    const mid = (r + l) / 2,
      z = floor + 0.55,
      u = mid + e * 0.25,
      tip = e < 0 ? Math.abs(r - mid) - 0.6 : Math.abs(l - mid) - 0.6;
    s.bar(q(u, -4.4, z - 0.4), q(u, -4.4, z + 0.95), 0.36, "steel", [...ahead, 0], 0.4, [0.62, 0.43, 0.02]);
    const on = (t) => q(u + e * t * Math.cos(lift), -4.4, z + 0.8 + t * Math.sin(lift));
    for (let k = 0; k < 6; k += 1)
      s.bar(on((k / 6) * tip), on(((k + 1) / 6) * tip), 0.09, "steel", [0, 0, 1], 0.11, k % 2 ? RED : WHITE);
    s.bar(
      q(u - e * 0.1, -5.4, floor),
      q(u - e * 0.1, -5.4, floor + 1.35),
      0.3,
      "steel",
      [...ahead, 0],
      0.24,
      [0.12, 0.13, 0.14],
    );
  }
};
