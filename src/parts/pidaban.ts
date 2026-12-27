// @ts-nocheck
/**
 * Pidaban ("dawn"), the footbridge of 2025 from Major's Hill Park over the way to Alexandra Bridge to Kiweki Point, by Patkau Architects: a slender curved deck of 104 m on a box of steel, with rails of flat bars that lean outwards more and less along the way.
 * Line and width from OpenStreetMap, shapes after photos by zzptichka of 19 November 2026 (Fotoshi, CC BY 4.0) and one from the air by Harleyd613 (Wikimedia Commons, CC BY-SA 4.0). Where its two pairs of legs stand is a guess: clear of the streets below. The drawings by Jay Odjick on them are not shown, because no open photo of them was found.
 */
import { readFileSync } from "node:fs";
import { band, lengths, penOf, sideways } from "./bands.ts";

const {
  bridge: { line: flat, foot },
} = JSON.parse(readFileSync(new URL("./kiweki.json", import.meta.url)));
const DECK = [0.33, 0.325, 0.31],
  KERB = [0.6, 0.59, 0.55],
  STEEL = [0.47, 0.48, 0.47],
  RAIL = [0.43, 0.44, 0.44],
  HALF = 2.75,
  LEGS = [
    [-244.0, 899.0],
    [-208.6, 858.9],
  ];
const far = lengths(flat),
  long = far.at(-1),
  rise = (t) => foot[0] + 0.05 + (foot.at(-1) + 0.06 - foot[0] - 0.05) * t + 2.2 * t * (1 - t);
const line = flat.map(([x, y], k) => [x, y, rise(far[k] / long)]),
  n = sideways(line),
  edge = (k, e) => [line[k][0] + n[k][0] * e, line[k][1] + n[k][1] * e, line[k][2]];
const fix = (p) => p.map((v) => +v.toFixed(2)),
  side = (e) => line.map((_, k) => fix([...edge(k, e), Math.min(foot[k], line[k][2] - 1.8)])),
  shut = (p) => [p[0], p[1], p[2], p[2]];
const one = side(HALF),
  two = side(-HALF).reverse(),
  ring = [shut(one[0]), ...one, shut(one.at(-1)), shut(two[0]), ...two, shut(two.at(-1)), shut(one[0])];
const xs = ring.map((p) => p[0]),
  ys = ring.map((p) => p[1]),
  X = Math.floor(Math.min(...xs)) - 2,
  Y = Math.floor(Math.min(...ys)) - 2,
  N = Math.ceil((Math.max(...xs) - X) / 2) + 2,
  M = Math.ceil((Math.max(...ys) - Y) / 2) + 2;
const level = (x, y) => {
  let best = Infinity,
    z = 0;
  for (let k = 1; k < line.length; k += 1) {
    const [a, b] = [line[k - 1], line[k]],
      u = [b[0] - a[0], b[1] - a[1]],
      t = Math.max(0, Math.min(1, ((x - a[0]) * u[0] + (y - a[1]) * u[1]) / (u[0] ** 2 + u[1] ** 2))),
      d = Math.hypot(a[0] + u[0] * t - x, a[1] + u[1] * t - y);
    if (d < best) {
      best = d;
      z = a[2] + (b[2] - a[2]) * t;
    }
  }
  return best < 7 ? z : 0;
};
export const DECKS = [
  {
    rings: [ring],
    grid: {
      x: X - 0.5,
      y: Y - 0.5,
      n: N,
      z: Array.from({ length: N * M }, (_, k) => +level(X + (k % N) * 2, Y + Math.floor(k / N) * 2).toFixed(2)),
    },
  },
];
export const CLEARS = line.filter((_, k) => k % 2 === 0).map(([x, y]) => [+x.toFixed(1), +y.toFixed(1), 4.2]);
const under = ([x, y]) => {
  const k = line.reduce(
    (b, p, q) => (Math.hypot(p[0] - x, p[1] - y) < Math.hypot(line[b][0] - x, line[b][1] - y) ? q : b),
    0,
  );
  return k;
};
/** Outlines round the feet of the legs. */
export const WALLS = LEGS.map(([x, y]) => [
  [x - 1.5, y - 1.5],
  [x + 1.5, y - 1.5],
  [x + 1.5, y + 1.5],
  [x - 1.5, y + 1.5],
]);

export const pidaban = (s, x, y, detail) => {
  const d = penOf(s),
    last = line.length - 1,
    at = (k, e, z) => {
      const [a, b, c] = edge(k, e);
      return [a, b, c + z];
    };
  const strip = (e0, z0, e1, z1, way, look, tone) => {
    for (let k = 1; k <= last; k += 1) {
      const m = [n[k][0] * way[0], n[k][1] * way[0], way[1]];
      d.face([at(k - 1, e0, z0), at(k, e0, z0), at(k, e1, z1), at(k - 1, e1, z1)], m, look, tone, [
        [far[k - 1], e0, 1e6, 0],
        [far[k], e0, 1e6, 0],
        [far[k], e1, 1e6, 0],
        [far[k - 1], e1, 1e6, 0],
      ]);
    }
  };
  strip(-HALF, 0, HALF, 0, [0, 1], "concrete", DECK);
  for (const e of [-1, 1]) {
    strip(e * (HALF - 0.02), 0.14, e * (HALF + 0.24), 0.14, [0, 1], "plaster", KERB);
    strip(e * (HALF - 0.02), 0, e * (HALF - 0.02), 0.14, [-e, 0], "plaster", KERB);
    strip(e * (HALF + 0.24), -0.34, e * (HALF + 0.24), 0.14, [e, 0], "plaster", KERB);
    strip(e * (HALF + 0.24), -0.34, e * 1.25, -1.25, [e, -2], "plaster", STEEL);
    /** The lean of the rail swings from nearly upright to well outwards and back. */
    const lean = (u) => e * (0.12 + 0.3 * Math.sin((u / long) * Math.PI * (e > 0 ? 1 : 1.6)) ** 2),
      rail = (u, z) => {
        const k = Math.min(last - 1, Math.max(0, far.findIndex((v) => v > u) - 1)),
          t = (u - far[k]) / (far[k + 1] - far[k]),
          a = at(k, e * (HALF + 0.1) + lean(u) * (z / 1.4), z),
          b = at(k + 1, e * (HALF + 0.1) + lean(u) * (z / 1.4), z);
        return a.map((v, i) => v + (b[i] - v) * t);
      };
    const each = detail ? 0.2 : 1.1,
      wide = detail ? 0.026 : 0.09;
    for (let u = 0.1; u < long - 0.1; u += each) {
      const [p, q] = [rail(u, 0.14), rail(u, 1.38)],
        [r, t] = [rail(Math.min(long - 0.02, u + wide * 2), 0.14), rail(Math.min(long - 0.02, u + wide * 2), 1.38)],
        k = under(p);
      d.face([p, r, t, q], [n[k][0] * e, n[k][1] * e, 0], "bronze", RAIL);
    }
    for (let u = 0; u < long - 2; u += 2)
      for (const [z, w] of detail
        ? [
            [1.4, 0.07],
            [0.98, 0.045],
          ]
        : [[1.4, 0.08]]) {
        const inner = z < 1.2 ? 0.1 : 0,
          p = rail(u, z),
          q = rail(Math.min(long - 0.01, u + 2), z),
          k = under(p);
        s.bar(
          p.map((v, i) => v - (i < 2 ? n[k][i] * e * inner : 0)),
          q.map((v, i) => v - (i < 2 ? n[k][i] * e * inner : 0)),
          w,
          "bronze",
          [0, 0, 1],
          0.03,
          RAIL,
        );
      }
  }
  strip(
    -1.25,
    -1.25,
    1.25,
    -1.25,
    [0, -1],
    "plaster",
    STEEL.map((v) => v * 0.85),
  );
  for (const leg of LEGS) {
    const k = under(leg),
      low = foot[k] - 0.5;
    for (const along of [-3, 3])
      for (const e of [-1, 1]) {
        const q = Math.min(last, Math.max(0, k + along)),
          top = at(q, e * 1.05, -1.2);
        s.bar(
          [
            leg[0] + n[k][0] * e * 0.4 + along * 0.1 * -n[k][1],
            leg[1] + n[k][1] * e * 0.4 + along * 0.1 * n[k][0],
            low,
          ],
          top,
          0.55,
          "plaster",
          [...n[k], 0],
          0.42,
          KERB,
        );
      }
    s.bar([leg[0], leg[1], low - 0.4], [leg[0], leg[1], foot[k] + 0.28], 2.3, "concrete", [...n[k], 0], 2.0, KERB);
  }
  /** Both ends rest on a wall of concrete in the slope. */
  const high = foot.map((v, k) => line[k][2] - v > 1.9);
  for (const k of [high.indexOf(true), high.lastIndexOf(true)])
    band(s, [at(k, -HALF - 0.2, -0.3), at(k, HALF + 0.2, -0.3)], [-0.5, 0.5], [-4.5, 0], "concrete", KERB);
};
