// @ts-nocheck
/**
 * Works that stand outside round the National Gallery of Canada, from its collection: One Hundred Foot Line by Roxy Paine (2010, stainless steel, 30.5 m), Black Nest (1989 to 1991) and Water Planet (2001) by Bill Vazan, Nature Will Reclaim You by Nicholas Galanin (2013, engraved limestone, about 3.7 by 5.5 m), Majestic by Michel de Broin (2011).
 * Places from OpenStreetMap, sizes from the Gallery where it gives them, shapes after photos by zzptichka (Fotoshi, CC BY 4.0) and Jeangagnon (Wikimedia Commons, CC BY-SA 4.0). The engraving of Nature Will Reclaim You is not drawn: no open photo shows it closely.
 */
import { band, boulder, groove, skin } from "./bands.ts";
import { PLACES } from "./kiweki.ts";
import { curve, tube } from "./maman.ts";
import { lathe } from "./old.ts";

const SHINE = [0.5, 0.52, 0.54],
  DIM = [0.036, 0.04, 0.038],
  GLOBE = [0.72, 0.7, 0.62],
  CUT = [0.13, 0.115, 0.105];
const pipe = (s, points, sides, tone, look = "bronze") => s.mesh({ ...tube(points, sides), look, tone }, 0, 0);
/** A bare trunk without branches: it leans, bends and thins out to nothing. [height, east, north, radius]. */
const TRUNK = [
  [-0.6, 0, 0, 0.5],
  [0, 0, 0, 0.46],
  [2.6, -0.05, 0.05, 0.4],
  [5.2, -0.3, 0.1, 0.37],
  [7.4, -0.42, 0.25, 0.34],
  [9.6, -0.1, 0.3, 0.31],
  [11.6, 0.32, 0.15, 0.28],
  [13.6, 0.45, -0.05, 0.25],
  [15.6, 0.12, -0.2, 0.22],
  [17.4, -0.12, -0.05, 0.19],
  [19.2, -0.18, 0.25, 0.165],
  [20.8, 0.12, 0.4, 0.14],
  [22.4, 0.02, 0.2, 0.115],
  [24.2, -0.15, 0.1, 0.09],
  [26, -0.05, 0.28, 0.066],
  [27.8, -0.2, 0.2, 0.045],
  [29.2, -0.12, 0.3, 0.028],
  [30.5, -0.2, 0.24, 0.008],
];
export const line = (s, _x, _y, detail) => {
  const [x, y, z] = PLACES.line,
    path = TRUNK.map(([h, a, b, r]) => [x + a, y + b, z + h, r]);
  pipe(
    s,
    detail
      ? curve(path, 4).map(([a, b, c, r], k) => [a, b, c, Math.max(0.006, r * (1 + 0.05 * Math.sin(k * 1.9)))])
      : path,
    detail ? 14 : 6,
    SHINE,
  );
  if (detail)
    for (const [h, turn, l] of [
      [6.3, 0.6, 0.35],
      [12.4, 3.3, 0.28],
      [16.6, 5.1, 0.24],
      [21.6, 2.2, 0.2],
    ]) {
      const k = TRUNK.findIndex(([v]) => v > h),
        [a, b] = [TRUNK[k - 1], TRUNK[k]],
        t = (h - a[0]) / (b[0] - a[0]),
        m = a.map((v, i) => v + (b[i] - v) * t);
      pipe(
        s,
        [
          [x + m[1], y + m[2], z + h, m[3] * 0.4],
          [
            x + m[1] + Math.cos(turn) * (m[3] + l * 0.5),
            y + m[2] + Math.sin(turn) * (m[3] + l * 0.5),
            z + h + l * 0.45,
            m[3] * 0.26,
          ],
          [x + m[1] + Math.cos(turn) * (m[3] + l), y + m[2] + Math.sin(turn) * (m[3] + l), z + h + l * 1.1, 0.02],
        ],
        7,
        SHINE,
      );
    }
};
const carved = (s, place, size, how, tone, detail, { bands, rounds }) => {
  boulder(s, place, size, tone, detail, { look: "plaster", ...how });
  if (!detail) return;
  const on = skin(place, size, how);
  for (let k = 0; k < bands; k += 1) {
    const v0 = 0.05 + (0.86 * k) / bands;
    groove(
      s,
      on,
      Array.from({ length: 57 }, (_, q) => {
        const u = q / 56;
        return [
          u,
          Math.min(
            0.96,
            Math.max(0.03, v0 + 0.045 * Math.sin(u * 12.6 + k * 0.35) + 0.03 * Math.sin(u * 31.4 + k * 0.6)),
          ),
        ];
      }),
      0.022,
      "plaster",
      CUT,
      0.03,
    );
  }
  rounds.forEach(([u, v, r], n) =>
    groove(
      s,
      on,
      Array.from({ length: 44 }, (_, q) => {
        const t = q * 0.42 + n,
          w = (r * q) / 44;
        return [
          u + (Math.cos(t) * w) / (size[0] * 2.6),
          Math.min(0.97, Math.max(0.02, v + (Math.sin(t) * w) / size[2])),
        ];
      }),
      0.026,
      "plaster",
      CUT.map((c) => c * 0.8),
      0.045,
    ),
  );
};
const river = (s, [x, y, z], r, many) => {
  for (let k = 0; k < many; k += 1) {
    const t = (k / many) * Math.PI * 2,
      w = 0.3 + 0.12 * Math.sin(k * 5.3),
      f = 0.42 + 0.14 * Math.sin(k * 3.1);
    boulder(
      s,
      [x + Math.cos(t) * r[0], y + Math.sin(t) * r[1], z],
      [w, w * 0.75, w * 0.6],
      [f, f * 0.95, f * 0.88],
      false,
      { seed: k + 2, turn: k * 37 },
    );
  }
};
export const nest = (s, _x, _y, detail) => {
  const p = PLACES.nest;
  carved(
    s,
    p,
    [2.1, 1.35, 2.6],
    { seed: 3, turn: 150, peak: 0.95, rough: 0.12, sunk: 0.2 },
    [0.31, 0.255, 0.23],
    detail,
    {
      bands: 26,
      rounds: [
        [0.1, 0.72, 0.3],
        [0.28, 0.2, 0.24],
        [0.45, 0.62, 0.3],
        [0.6, 0.24, 0.26],
        [0.74, 0.7, 0.26],
        [0.88, 0.3, 0.26],
      ],
    },
  );
  if (detail) river(s, p, [1.5, 1.15], 20);
};
export const planet = (s, _x, _y, detail) => {
  const p = PLACES.planet;
  carved(
    s,
    p,
    [3.0, 1.35, 1.83],
    { seed: 14, turn: 62, peak: 1.15, rough: 0.12, sunk: 0.2 },
    [0.33, 0.325, 0.31],
    detail,
    {
      bands: 16,
      rounds: [
        [0.05, 0.5, 0.3],
        [0.32, 0.35, 0.26],
        [0.55, 0.55, 0.3],
        [0.82, 0.4, 0.26],
      ],
    },
  );
  if (detail) river(s, p, [1.85, 1.1], 20);
};
export const reclaim = (s, _x, _y, detail) => {
  const [x, y, z] = PLACES.reclaim;
  for (const [a, b, l, w, h, k] of [
    [0, 0, 5.2, 3.5, 0.3, 6],
    [1.9, -0.9, 2.2, 1.5, 0.46, 12],
    [-1.7, 0.8, 2.3, 1.4, 0.36, 19],
  ])
    boulder(s, [x + a, y + b, z], [l, w, h], [0.42, 0.41, 0.385], detail, {
      look: "plaster",
      seed: k,
      turn: 25 + k * 3,
      peak: 5,
      rough: 0.12,
      sunk: 0.3,
    });
};
/** Majestic: old street lamps as the rays of a star. [east, north, up from the middle, what sits at the end]. */
const HUB = 3.4,
  RAYS = [
    [-0.4, 0.6, 4.5, "globe"],
    [1.0, -0.4, 4.5, "arms"],
    [-3.75, -1.2, 1.9, "lantern"],
    [2.7, 1.5, 1.45, "globe"],
    [1.9, 2.3, -0.05, "lantern"],
    [1.55, -1.8, -0.9, "ball"],
    [-1.2, 1.4, -0.9, "ball"],
    [-1.65, -0.6, -3.42, "foot"],
    [-0.4, 1.8, -3.42, "foot"],
    [2.15, -1.5, -3.42, "foot"],
  ];
export const majestic = (s, _x, _y, detail) => {
  const [x, y, z] = PLACES.majestic,
    mid = [x, y, z + HUB],
    n = detail ? 9 : 4;
  for (const [a, b, c, end] of RAYS) {
    const l = Math.hypot(a, b, c),
      at = (t, r) => [mid[0] + a * t, mid[1] + b * t, mid[2] + c * t, r],
      tip = at(1, 0);
    pipe(
      s,
      detail
        ? [
            at(0.02, 0.13),
            at(0.09, 0.15),
            at(0.1, 0.2),
            at(0.14, 0.2),
            at(0.15, 0.13),
            at(0.24, 0.12),
            at(0.25, 0.09),
            at(0.7, 0.07),
            at(0.98, 0.055),
          ]
        : [at(0.02, 0.14), at(1, 0.06)],
      n,
      DIM,
    );
    if (end === "globe") {
      if (detail)
        lathe(
          s,
          tip.slice(0, 2),
          [
            [0.06, tip[2] - 0.1],
            [0.17, tip[2] + 0.02],
            [0.2, tip[2] + 0.18],
            [0.12, tip[2] + 0.34],
            [0, tip[2] + 0.44],
          ],
          10,
          0,
          "plaster",
          GLOBE,
        );
      else s.bar(tip.slice(0, 3), [tip[0], tip[1], tip[2] + 0.4], 0.3, "plaster", [1, 0, 0], 0.3, GLOBE);
    }
    if (end === "ball" && detail)
      lathe(
        s,
        tip.slice(0, 2),
        [
          [0.02, tip[2] - 0.1],
          [0.1, tip[2]],
          [0.02, tip[2] + 0.1],
        ],
        8,
        0,
        "bronze",
        DIM,
      );
    if (end === "lantern") {
      const f = (t, r) => at(1 + t / l, r);
      pipe(s, [f(-0.05, 0.07), f(0.08, 0.13)], 4, DIM);
      pipe(s, [f(0.08, 0.12), f(0.4, 0.17)], 4, GLOBE, "plaster");
      pipe(s, [f(0.4, 0.21), f(0.56, 0.03)], 4, DIM);
    }
    if (end === "arms")
      for (const e of [-1, 1]) {
        const q = at(0.72, 0.035),
          p = [
            [...q],
            [q[0] + e * 0.35, q[1], q[2] + 0.75, 0.032],
            [q[0] + e * 0.8, q[1], q[2] + 1.0, 0.03],
            [q[0] + e * 1.15, q[1], q[2] + 0.98, 0.028],
          ];
        pipe(s, detail ? curve(p, 4) : p, detail ? 6 : 3, DIM);
        if (detail)
          lathe(
            s,
            [q[0] + e * 1.25, q[1]],
            [
              [0.16, q[2] + 0.88],
              [0.2, q[2] + 0.95],
              [0.08, q[2] + 1.08],
              [0, q[2] + 1.09],
            ],
            9,
            0,
            "bronze",
            DIM,
          );
      }
    if (end === "foot")
      lathe(
        s,
        tip.slice(0, 2),
        [
          [0.62, z - 0.2],
          [0.62, z + 0.05],
          [0, z + 0.06],
        ],
        detail ? 18 : 6,
        0,
        "concrete",
        [0.5, 0.48, 0.44],
      );
  }
  pipe(
    s,
    [
      [mid[0], mid[1], mid[2] - 0.32, 0.12],
      [mid[0], mid[1], mid[2] - 0.12, 0.27],
      [mid[0], mid[1], mid[2] + 0.12, 0.27],
      [mid[0], mid[1], mid[2] + 0.32, 0.12],
    ],
    detail ? 10 : 5,
    DIM,
  );
  if (detail)
    band(
      s,
      [
        [x - 1.2, y + 1.4, z + 0.12],
        [x - 1.9, y + 1.1, z + 0.12],
      ],
      [-0.14, 0.14],
      [-0.12, 0.12],
      "bronze",
      DIM,
    );
};
