// @ts-nocheck
/**
 * Royal Canadian Navy Monument, 2012, by Al McWilliams, Joost Bakker and Bruce Haden: a white marble wall like a sail with a gilded ball on its falling edge, on a terrace of pale stone.
 * Place, length and height from the laser scan of 2020, its shape from Royal Canadian Navy Monument sail.jpg on Wikimedia Commons. The mast that belongs to it is not drawn: its place is not in the map or the scan.
 */
import { lathe } from "./old.ts";
import { frameOf, pen } from "./classic.ts";

const MARBLE = [0.72, 0.72, 0.71],
  TERRACE = [0.56, 0.56, 0.55],
  GOLD = [0.62, 0.4, 0.1];
/** u runs from the low end in the north to the high end in the south, v towards the lawn in the south west. */
const N = [-1066.5, 41.5],
  S = [-1063.1, 31.0],
  LONG = Math.hypot(S[0] - N[0], S[1] - N[1]);
const at = (u, v, z) => {
  const c = (S[0] - N[0]) / LONG,
    k = (S[1] - N[1]) / LONG;
  return [N[0] + c * u + k * v, N[1] + k * u - c * v, z];
};
export const WALLS = [
  [
    [-0.2, -0.6],
    [LONG + 0.2, -0.6],
    [LONG + 0.2, 0.6],
    [-0.2, 0.6],
  ].map(([u, v]) => at(u, v, 0).slice(0, 2)),
];
export const navy = (s, x, y, detail) => {
  const d = pen(s, frameOf(0, [0, 0])),
    low = 4.05,
    high = 6.45,
    foot = [0, LONG],
    top = [0.5, LONG - 2.0],
    n = (v) => {
      const a = at(0, 0, 0),
        b = at(0, v, 0);
      return [b[0] - a[0], b[1] - a[1], 0.05];
    };
  for (const e of [-1, 1])
    d.face(
      [at(foot[0], 0.42 * e, -1), at(foot[1], 0.42 * e, -1), at(top[1], 0.22 * e, high), at(top[0], 0.22 * e, low)],
      n(e),
      "masonry:3",
      MARBLE,
      [
        [foot[0], -1, LONG, 1],
        [foot[1], -1, LONG, 1],
        [top[1], high, LONG, 1],
        [top[0], low, LONG, 1],
      ],
    );
  for (const [f, t, z, e] of [
    [foot[0], top[0], low, -1],
    [foot[1], top[1], high, 1],
  ])
    d.face(
      [at(f, -0.42, -1), at(f, 0.42, -1), at(t, 0.22, z), at(t, -0.22, z)],
      [(S[0] - N[0]) * e, (S[1] - N[1]) * e, 1],
      "plaster",
      MARBLE,
    );
  d.face(
    [at(top[0], -0.22, low), at(top[1], -0.22, high), at(top[1], 0.22, high), at(top[0], 0.22, low)],
    [0, 0, 1],
    "plaster",
    MARBLE,
  );
  const u = top[0] + (top[1] - top[0]) * 0.375,
    z = low + (high - low) * 0.375 + 0.28,
    [bx, by] = at(u, 0, 0),
    R = 0.62,
    rings = detail ? 14 : 5;
  lathe(
    s,
    [bx, by],
    Array.from({ length: rings + 1 }, (_, k) => {
      const a = -Math.PI / 2 + (Math.PI * k) / rings;
      return [Math.max(0.001, Math.cos(a) * R), z + Math.sin(a) * R];
    }),
    detail ? 28 : 8,
    0,
    "bronze",
    GOLD,
    detail,
  );
  for (const [ring, h, look] of [
    [
      [
        [-1.5, 0.3],
        [-0.6, 3.6],
        [4.6, 2.1],
        [4.6, 0.3],
      ],
      0.34,
      "terrace",
    ],
    [
      [
        [2.6, 0.3],
        [2.6, 2.7],
        [LONG + 1.2, 2.3],
        [LONG + 3.6, 0.2],
        [LONG + 2.4, -1.4],
        [LONG, -1.4],
      ],
      0.16,
      "terrace",
    ],
  ]) {
    d.lid(
      ring.map(([a, b]) => at(a, b, 0).slice(0, 2)),
      h,
      look,
      TERRACE,
    );
    ring.forEach((p, k) => {
      const q = ring[(k + 1) % ring.length],
        a = at(...p, h),
        b = at(...q, h),
        m = ring.reduce((sum, c) => [sum[0] + c[0] / ring.length, sum[1] + c[1] / ring.length], [0, 0]),
        c = at(...m, 0),
        out = [b[1] - a[1], a[0] - b[0], 0],
        side = (a[0] - c[0]) * out[0] + (a[1] - c[1]) * out[1] > 0 ? out : out.map((v) => -v);
      d.face([[a[0], a[1], -1], [b[0], b[1], -1], b, a], side, "masonry:3", TERRACE);
    });
  }
};
