// @ts-nocheck
/**
 * Kiweki Point, once Nepean Point, as it opened again in May 2025: the round lookout on timber ribs (Whispering Point), the walk under its rim, the paths and the steps, the long seats. By Patkau Architects and Janet Rosenberg & Studio.
 * Lines from OpenStreetMap laid on the ground of the page (kiweki.py), shapes after photos by zzptichka of 19 November 2026 (Fotoshi, CC BY 4.0) and one from the air by Harleyd613 of 22 July 2024 (Wikimedia Commons, CC BY-SA 4.0). No drawing with heights is public: how high the rim stands over the walk is a guess from the photos.
 */
import { readFileSync } from "node:fs";
import { band, boulder, penOf } from "./bands.ts";
import { lathe } from "./old.ts";

const { floor, south, north, back, steps, under, rim, top, works } = JSON.parse(
  readFileSync(new URL("./kiweki.json", import.meta.url)),
);
/** Where each work stands; what stands beside the walk keeps clear of its paving. */
export const PLACES = Object.fromEntries(
  Object.entries(works).map(([name, [x, y, z, a, b]]) => {
    if (a === undefined) return [name, [x, y, z]];
    const l = Math.hypot(x - a, y - b),
      far = Math.max(l, 3.1) / l;
    return [name, [a + (x - a) * far, b + (y - b) * far, z, a, b]];
  }),
);
const PAVING = [0.5, 0.48, 0.44],
  SEAT = [0.56, 0.54, 0.5],
  TIMBER = [0.52, 0.33, 0.165],
  DARK = [0.2, 0.115, 0.055],
  EDGE = [0.62, 0.6, 0.55],
  RAIL = [0.4, 0.41, 0.41],
  PLINTH = [0.36, 0.35, 0.33],
  GRAVEL = [0.19, 0.18, 0.17],
  LOW = [0.47, 0.45, 0.41];
const MIDDLE = [-375.9, 993.3],
  LAWN = [-375.0, 993.1],
  RIM = 17.2,
  FOOT = 13.75,
  SILL = 0.46,
  INNER = 9.1,
  TOP = top + 0.06,
  TURN = 72;
const angle = (k) => (k / TURN) * Math.PI * 2,
  spot = ([x, y], r, a, z) => [x + Math.cos(a) * r, y + Math.sin(a) * r, z],
  between = (list, a) => {
    const u = ((a / (Math.PI * 2)) * TURN + TURN) % TURN,
      k = Math.floor(u);
    return list[k % TURN] + (list[(k + 1) % TURN] - list[k % TURN]) * (u - k);
  };
/** Where the lookout stands free of the hill, so that somebody can walk under its rim. */
const free = (k) => TOP - under[(k + TURN) % TURN] > 3.2,
  loose = (k) => TOP - rim[(k + TURN) % TURN] > 0.6;
/** The height of the lookout's floor: paving round a low round lawn. */
const surface = (x, y) => {
  const r = Math.hypot(x - LAWN[0], y - LAWN[1]);
  return r > INNER ? TOP : r > 3.4 ? TOP + 0.47 + 0.4 * (1 - (r - 3.4) / (INNER - 3.4)) : TOP + 0.7;
};
const ring = Array.from({ length: TURN + 1 }, (_, k) => {
  const [x, y] = spot(MIDDLE, RIM - 0.25, angle(k));
  return [x, y, TOP, Math.min(TOP, rim[k % TURN])].map((v) => +v.toFixed(2));
});
const X = -395,
  Y = 974,
  N = 21;
export const DECKS = [
  {
    rings: [ring],
    grid: {
      x: X - 0.5,
      y: Y - 0.5,
      n: N,
      z: Array.from({ length: N * N }, (_, k) => +surface(X + (k % N) * 2, Y + Math.floor(k / N) * 2).toFixed(2)),
    },
  },
  { rings: floor.rings.map((r) => r.map(([x, y]) => [x, y, 0, 0])), grid: floor.grid, low: true },
];
const sides = (line, to) =>
  line
    .slice(1)
    .flatMap((b, k) =>
      [...line[k].slice(0, 2), ...b.slice(0, 2), 0.01, to, Math.min(line[k][2], b[2]), -1].map((v) => +v.toFixed(2)),
    );
const chord = (r, to) =>
  Array.from({ length: TURN }, (_, k) => k)
    .filter((k) => free(k) && free(k + 1))
    .flatMap((k) =>
      sides([spot(MIDDLE, r, angle(k), under[k]), spot(MIDDLE, r, angle(k + 1), under[(k + 1) % TURN])], to),
    );
/** What stops a walker: the timber wall under the rim, and the seats. */
export const EDGES = [
  ...chord(FOOT - 0.1, 3),
  ...chord(FOOT + 0.85, 0.25),
  ...sides(south, 0.25),
  ...sides(north, 0.25),
  ...sides(back, 0.25),
];
const along = (line, each) => line.filter((_, k) => k % each === 0).map(([x, y]) => [+x.toFixed(1), +y.toFixed(1)]);
/** Circles without trees and other people's things: the lookout, the seats, the steps and the paving. */
export const CLEARS = [
  [...MIDDLE, RIM + 0.6],
  ...[...along(south, 3), ...along(north, 3), ...along(back, 3), ...along(steps, 5)].map(([x, y]) => [x, y, 1.9]),
  ...floor.at
    .filter((_, k) => k % 3 === 0)
    .flatMap((x, k) => {
      const y = floor.at[k * 3 + 1];
      return Number.isInteger(x / 2) && Number.isInteger(y / 2) ? [[x, y, 1.6]] : [];
    }),
];

/** One timber rib: up behind the seat, then out under the rim. [distance from the middle, share of the height]. */
const CURVE = [
  [13.95, 0],
  [13.86, 0.24],
  [13.95, 0.46],
  [14.35, 0.67],
  [15.05, 0.82],
  [16.0, 0.93],
  [17.0, 1],
];
const lookout = (s, detail) => {
  const d = penOf(s),
    sector = (k, r0, r1, z, n, look, tone) =>
      d.face(
        [
          spot(MIDDLE, r0, angle(k), z),
          spot(MIDDLE, r1, angle(k), z),
          spot(MIDDLE, r1, angle(k + 1), z),
          spot(MIDDLE, r0, angle(k + 1), z),
        ],
        n,
        look,
        tone,
        [
          [angle(k) * r1, r0, 1e6, 0],
          [angle(k) * r1, r1, 1e6, 0],
          [angle(k + 1) * r1, r1, 1e6, 0],
          [angle(k + 1) * r1, r0, 1e6, 0],
        ],
      );
  for (let k = 0; k < TURN; k += 1) sector(k, INNER - 1.2, RIM - 0.2, TOP, [0, 0, 1], "concrete", PAVING);
  const high = (a) => TOP - 0.55 - between(under, a) - SILL,
    curve = (a, q, into = 0) =>
      spot(
        MIDDLE,
        CURVE[q][0] - into * (q < 3 ? 1 : 0.35),
        a,
        between(under, a) + SILL + high(a) * CURVE[q][1] + into * (q < 3 ? 0 : 0.8),
      );
  for (let k = 0; k < TURN; k += 1) {
    if (!free(k) || !free(k + 1)) {
      if (loose(k) || loose(k + 1)) {
        const [a, b] = [angle(k), angle(k + 1)],
          g = [k, k + 1].map((q) => rim[q % TURN] - 0.4);
        d.face(
          [
            spot(MIDDLE, RIM - 0.2, a, g[0]),
            spot(MIDDLE, RIM - 0.2, b, g[1]),
            spot(MIDDLE, RIM - 0.2, b, TOP - 0.5),
            spot(MIDDLE, RIM - 0.2, a, TOP - 0.5),
          ],
          [Math.cos(a), Math.sin(a)],
          "concrete",
          SEAT,
        );
      }
    } else
      for (let q = 1; q < CURVE.length; q += 1) {
        const [a, b] = [angle(k), angle(k + 1)],
          p = [curve(a, q - 1, 0.3), curve(b, q - 1, 0.3), curve(b, q, 0.3), curve(a, q, 0.3)],
          rise = CURVE[q][1] - CURVE[q - 1][1],
          out = CURVE[q][0] - CURVE[q - 1][0],
          n = [Math.cos(a) * rise * 4, Math.sin(a) * rise * 4, -Math.max(out, 0)];
        d.face(p, n, "plaster", detail ? DARK : TIMBER.map((v, i) => v * 0.6 + DARK[i] * 0.4));
      }
  }
  /** The ribs themselves, each a board on edge. */
  const each = detail ? 0.56 / FOOT : 2.2 / FOOT,
    many = Math.floor((Math.PI * 2) / each),
    half = detail ? 0.055 : 0.16;
  for (let k = 0; k < many; k += 1) {
    const a = (k / many) * Math.PI * 2,
      slot = (a / (Math.PI * 2)) * TURN;
    if (!free(Math.floor(slot)) || !free(Math.floor(slot) + 1)) continue;
    const side = [-Math.sin(a), Math.cos(a)],
      move = (p, e) => [p[0] + side[0] * e, p[1] + side[1] * e, p[2]],
      warm = TIMBER.map((v) => v * (0.9 + 0.2 * (Math.sin(k * 91.7) * 0.5 + 0.5)));
    for (let q = detail ? 1 : 2; q < CURVE.length; q += detail ? 1 : 2) {
      const [p, r] = [q - (detail ? 1 : 2), q].map((c) => [curve(a, c), curve(a, c, 0.3)]),
        rise = p[0].map((v, i) => r[0][i] - v),
        n = [Math.cos(a) * rise[2], Math.sin(a) * rise[2], -Math.hypot(rise[0], rise[1])];
      for (const e of [-1, 1])
        d.face(
          [move(p[0], e * half), move(r[0], e * half), move(r[1], e * half), move(p[1], e * half)],
          [side[0] * e, side[1] * e],
          "plaster",
          warm,
        );
      d.face([move(p[0], -half), move(p[0], half), move(r[0], half), move(r[0], -half)], n, "plaster", warm);
    }
  }
  /** The pale edge, leaning outwards, with a slim rail on it. */
  for (let k = 0; k < TURN; k += 1) {
    if (!loose(k) && !loose(k + 1)) continue;
    const [a, b] = [angle(k), angle(k + 1)],
      n = [Math.cos((a + b) / 2), Math.sin((a + b) / 2)],
      strip = (r0, z0, r1, z1, way) =>
        d.face(
          [spot(MIDDLE, r0, a, z0), spot(MIDDLE, r0, b, z0), spot(MIDDLE, r1, b, z1), spot(MIDDLE, r1, a, z1)],
          way,
          "plaster",
          EDGE,
        );
    strip(RIM - 0.3, TOP - 0.62, RIM + 0.12, TOP + 0.06, [...n, -0.4]);
    strip(RIM + 0.12, TOP + 0.06, RIM - 0.25, TOP + 0.06, [0, 0, 1]);
    strip(
      RIM - 0.25,
      TOP + 0.06,
      RIM - 0.25,
      TOP,
      n.map((v) => -v),
    );
    strip(RIM - 0.3, TOP - 0.62, 16.6, TOP - 0.6, [0, 0, -1]);
    s.bar(
      spot(MIDDLE, RIM - 0.12, a, TOP + 1.12),
      spot(MIDDLE, RIM - 0.12, b, TOP + 1.12),
      0.07,
      "bronze",
      [0, 0, 1],
      0.03,
      RAIL,
    );
    for (let q = 0; q < (detail ? 9 : 2); q += 1) {
      const c = a + ((b - a) * q) / (detail ? 9 : 2),
        w = detail ? 0.014 : 0.03,
        t = [-Math.sin(c) * w, Math.cos(c) * w],
        [x, y] = spot(MIDDLE, RIM - 0.12, c);
      d.face(
        [
          [x - t[0], y - t[1], TOP + 0.06],
          [x + t[0], y + t[1], TOP + 0.06],
          [x + t[0], y + t[1], TOP + 1.1],
          [x - t[0], y - t[1], TOP + 1.1],
        ],
        [Math.cos(c), Math.sin(c)],
        "bronze",
        RAIL,
      );
    }
  }
  const many2 = detail ? 48 : 18;
  lathe(
    s,
    LAWN,
    [
      [INNER, TOP],
      [INNER - 0.06, TOP + 0.45],
      [INNER - 0.75, TOP + 0.49],
    ],
    many2,
    0,
    "concrete",
    SEAT,
    true,
  );
  lathe(
    s,
    LAWN,
    [
      [INNER - 0.75, TOP + 0.47],
      [3.4, TOP + 0.87],
    ],
    many2,
    0,
    "grass",
    undefined,
    true,
  );
  lathe(
    s,
    LAWN,
    [
      [3.4, TOP + 0.72],
      [0, TOP + 0.7],
    ],
    detail ? 20 : 8,
    0,
    "flat",
    GRAVEL,
  );
  /** The stones of the old foot of Champlain, now seats in a round. */
  for (let k = 0; k < 11; k += 1) {
    const a = (k / 11) * Math.PI * 2 + 0.2,
      r = 2.7 + (k % 3) * 0.35,
      [x, y] = spot(LAWN, r, a),
      t = a + Math.PI / 2 + ((k % 4) - 1.5) * 0.09,
      l = 0.55 + (k % 3) * 0.12,
      h = 0.42 + (k % 2) * 0.12;
    s.bar(
      [x - Math.cos(t) * l, y - Math.sin(t) * l, TOP + 0.62 + h / 2],
      [x + Math.cos(t) * l, y + Math.sin(t) * l, TOP + 0.62 + h / 2],
      0.78,
      "plaster",
      [0, 0, 1],
      h,
      PLINTH,
    );
  }
  if (detail)
    for (const [a, r, l, k] of [
      [2.4, 5.4, 1.5, 3],
      [2.75, 6.1, 1.0, 5],
      [5.6, 5.8, 1.2, 8],
    ])
      boulder(s, [...spot(LAWN, r, a).slice(0, 2), TOP + 0.62], [l, l * 0.7, 0.42], LOW, true, {
        seed: k,
        turn: k * 40,
      });
  /** The long seat of concrete at the foot of the ribs. */
  const arc = [];
  for (let k = 0; k <= TURN * 2; k += 1)
    if (free(k) && k < TURN + 40 && k > 0) arc.push(k);
    else if (arc.length > 20) break;
    else arc.length = 0;
  band(
    s,
    arc.map((k) => spot(MIDDLE, FOOT, angle(k), under[k % TURN])),
    [-0.35, 0.85],
    [-0.6, SILL],
    "concrete",
    SEAT,
  );
};
const paving = (s, detail) => {
  const p = (k) => floor.at.slice(k * 3, k * 3 + 3),
    d = penOf(s),
    count = new Map(),
    { index } = floor;
  for (let k = 0; k < index.length; k += 3) {
    const t = [0, 1, 2].map((q) => index[k + q]),
      list = t.map(p),
      u = list[1].map((v, q) => v - list[0][q]),
      w = list[2].map((v, q) => v - list[0][q]);
    d.face(
      list,
      [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
      "concrete",
      PAVING,
      list.map((v) => [v[0], v[1], 1e6, 0]),
    );
    t.forEach((a, q) => {
      const b = t[(q + 1) % 3],
        key = a < b ? `${a},${b}` : `${b},${a}`;
      count.set(key, count.has(key) ? null : [a, b]);
    });
  }
  if (detail)
    for (const e of count.values())
      if (e) {
        const [a, b] = e.map(p);
        d.face(
          [a, b, [b[0], b[1], b[2] - 0.3], [a[0], a[1], a[2] - 0.3]],
          [b[1] - a[1], a[0] - b[0]],
          "plaster",
          PAVING.map((v) => v * 0.8),
        );
      }
};
/** Wide flat treads down the hill, as the path of 1988 by Cornelia Hahn Oberlander has them. */
const stair = (s) => {
  let from = 0;
  steps.forEach((p, k) => {
    const far = Math.hypot(p[0] - steps[from][0], p[1] - steps[from][1]);
    if (k === from || (Math.abs(p[2] - steps[from][2]) < 0.16 && far < 2.8 && k < steps.length - 1)) return;
    const part = steps.slice(from, k + 1),
      z = Math.max(...part.map((q) => q[2])) + 0.09;
    band(
      s,
      part.map(([x, y]) => [x, y, z]),
      [-1.1, 1.1],
      [-0.5, 0],
      "concrete",
      SEAT,
      { cap: ["plaster", PAVING] },
    );
    from = k;
  });
};
export const kiweki = (s, x, y, detail) => {
  lookout(s, detail);
  paving(s, detail);
  if (detail) stair(s);
  band(s, south, [-0.32, 0.32], [-0.4, 0.38], "concrete", SEAT);
  band(
    s,
    south,
    [-0.36, 0.36],
    [0.38, 0.47],
    "plaster",
    TIMBER.map((v) => v * 0.85),
  );
  band(s, north, [-0.3, 0.3], [-0.4, 0.5], "concrete", SEAT);
  band(s, back, [-0.3, 0.3], [-0.5, 0.52], "concrete", SEAT);
  const [a, b, c] = works.innini;
  lathe(
    s,
    [a, b],
    [
      [2.5, c - 0.2],
      [2.5, c + 0.09],
      [0, c + 0.1],
    ],
    detail ? 28 : 10,
    0,
    "flat",
    GRAVEL,
  );
};
