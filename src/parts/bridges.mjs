/**
 * The two bridges over the canal beside the old Post Office as they stood about 1893: Sappers' Bridge of 1827 with its stone arch and the walk that hangs on iron on its south side, and Dufferin Bridge of 1872 with three flat iron arches between stone piers. Between them the ground is open down to the water; a low round wall closes the corner in the east.
 * Shapes after photos of 1877 to 1896 (Topley Studio and others, Wikimedia Commons, public domain), only looked at. Line, width and the quay between them are in src/old/bridges.json. How long the arches were, how high the parapets and what the iron looked like close by is measured by eye on those photos.
 * A bridge is drawn in metres along it from its west end and to the left of it.
 */
import { readFileSync } from "node:fs";
import { ShapeUtils, Vector2 } from "three";
import { DUFFERIN, dug, HALF, SAPPERS, WALL } from "../old/quay.ts";
import { penOf } from "./bands.mjs";
import { frameOf, pen } from "./classic.mjs";
import { spot, storey } from "./gothic.mjs";

const { x: GX, y: GY, n: GN, z: GZ } = JSON.parse(readFileSync(new URL("./gorge.json", import.meta.url)));
/** The ground of today as the page draws it, the higher one of the two ways to cut a square into triangles. */
const today = (x, y) => {
  const u = Math.max(0, Math.min(GN - 1.001, (x - GX) / 2)),
    v = Math.max(0, Math.min(GZ.length / GN - 1.001, (y - GY) / 2)),
    a = Math.floor(u),
    b = Math.floor(v),
    p = u - a,
    q = v - b,
    [o, r, t, s] = [GZ[b * GN + a], GZ[b * GN + a + 1], GZ[(b + 1) * GN + a], GZ[(b + 1) * GN + a + 1]];
  return Math.max(
    p > q ? o + (r - o) * p + (s - r) * q : o + (s - t) * p + (t - o) * q,
    p + q < 1 ? o + (r - o) * p + (t - o) * q : s + (t - s) * (1 - p) + (r - s) * (1 - q),
  );
};
export const ground = (x, y) => dug(x, y, today(x, y));
export const ROCK = [0.4, 0.365, 0.3],
  DRESSED = [0.5, 0.46, 0.38];
const IRON = [0.115, 0.125, 0.115],
  PAINT = [0.3, 0.305, 0.28],
  DARK = [0.055, 0.06, 0.055],
  OAK = [0.17, 0.135, 0.1],
  RUBBLE = "masonry:0",
  CUT = "masonry:3";
const DECK = 8.75,
  RAIL = 8.86,
  mix = (a, b, t) => a + (b - a) * t,
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  soft = (t) => {
    const s = clamp(t, 0, 1);
    return s * s * (3 - 2 * s);
  },
  fix = (v) => +v.toFixed(2);
/** Where the stone piers of Dufferin Bridge stand, and the arch of Sappers' Bridge: both ends, where it begins and its crown under the road. */
const PIERS = [23, 37.5, 52, 66.5],
  ARCH = { from: 26.8, to: 52.8, spring: 66, under: 0.85 },
  WALK = -6.2,
  CORNER = [69, 55.5],
  GATE = 6.6;
/** The road is a straight slope, nowhere below the ground it leaves, and lies down on it at both ends. */
const roadOn = (frame, slope) => (s, left) => {
  const a = clamp(s, 0, frame.long),
    z = today(...frame.at(a, clamp(left, -DECK, DECK)));
  return mix(z + 0.04, Math.max(slope(a), z + 0.07), soft(Math.min(a, frame.long - a) / 5));
};
export const upper = roadOn(DUFFERIN, (s) =>
    s < 23 ? mix(74.85, 74.2, s / 23) : s < 68 ? mix(74.2, 72.65, (s - 23) / 45) : 72.65 - (s - 68) * 0.018,
  ),
  lower = roadOn(SAPPERS, (s) => 74.3 - s * 0.033);
const steps = (from, to, each, ...more) =>
  [
    ...new Set([
      ...Array.from({ length: Math.ceil((to - from) / each) }, (_, k) => from + k * each),
      to,
      ...more.filter((v) => v > from && v < to),
    ]),
  ].sort((a, b) => a - b);

/** A floor for src/bridge/raised.ts: its outline with the ground under it, its heights every two metres, and the mesh of its earth and planks. */
const floorOf = (ring, level, mesh) => {
  const shut = [...ring, ring[0]].map((p) => p.map(fix)),
    xs = ring.map((p) => p[0]),
    ys = ring.map((p) => p[1]),
    X = Math.floor(Math.min(...xs)) - 2,
    Y = Math.floor(Math.min(...ys)) - 2,
    N = Math.ceil((Math.max(...xs) - X) / 2) + 2,
    M = Math.ceil((Math.max(...ys) - Y) / 2) + 2;
  return {
    rings: [shut],
    grid: {
      x: X - 0.5,
      y: Y - 0.5,
      n: N,
      z: Array.from({ length: N * M }, (_, k) => fix(level(X + (k % N) * 2, Y + Math.floor(k / N) * 2))),
    },
    v: mesh.v.map((v) => +v.toFixed(3)),
    t: mesh.t,
  };
};
/** Rows of points, each [x, y, z, metres from the edge], woven into a sheet that looks up. */
const woven = (rows) => {
  const n = rows[0].length,
    t = [];
  for (let k = 1; k < rows.length; k += 1)
    for (let q = 1; q < n; q += 1) {
      const [a, b, c, d] = [(k - 1) * n + q - 1, k * n + q - 1, k * n + q, (k - 1) * n + q],
        up = (p, r, s) => {
          const [i, j, l] = [p, r, s].map((e) => rows[Math.floor(e / n)][e % n]);
          t.push(...((j[0] - i[0]) * (l[1] - i[1]) - (j[1] - i[1]) * (l[0] - i[0]) > 0 ? [p, r, s] : [p, s, r]));
        };
      up(a, b, c);
      up(a, c, d);
    }
  return { v: rows.flat(2), t };
};
const way = (frame, level, closed) => {
  const at = steps(0, frame.long, 2, ...closed.flat(2)),
    side = (left) =>
      at.flatMap((s) => {
        const [x, y] = frame.at(s, left),
          z = level(s, left),
          low = ground(x, y),
          shut = (a) => closed[left > 0 ? 0 : 1].some(([from, to]) => a >= from && a <= to),
          p = [x, y, z, shut(s) ? z : low];
        return shut(s - 0.01) !== shut(s + 0.01) && s > 0 && s < frame.long
          ? shut(s - 0.01)
            ? [
                [x, y, z, z],
                [x, y, z, low],
              ]
            : [
                [x, y, z, low],
                [x, y, z, z],
              ]
          : [p];
      });
  return floorOf(
    [...side(-DECK), ...side(DECK).reverse()],
    (x, y) => level(...frame.of(x, y)),
    woven(
      at.map((s) =>
        [-DECK, -6.25, -3, 0, 3, 6.25, DECK].map((left) => [
          ...frame.at(s, left),
          level(s, left),
          DECK - Math.abs(left),
        ]),
      ),
    ),
  );
};
export const UPPER = way(DUFFERIN, upper, [
    [],
    [
      [0, PIERS[0]],
      [CORNER[0], DUFFERIN.long],
    ],
  ]),
  LOWER = way(SAPPERS, lower, [
    [
      [0, GATE],
      [CORNER[1], SAPPERS.long],
    ],
    [],
  ]);

/** The round wall in the corner, from Dufferin Bridge to Sappers' Bridge. */
const ENDS = [DUFFERIN.at(CORNER[0], -RAIL), SAPPERS.at(CORNER[1], RAIL)],
  BEND = Array.from({ length: 13 }, (_, k) => {
    const t = k / 12,
      out = 4 * t * (1 - t) * 2.6;
    return [mix(ENDS[0][0], ENDS[1][0], t) + 0.59 * out, mix(ENDS[0][1], ENDS[1][1], t) + 0.81 * out];
  });
const between = (x, y) => {
  const a = upper(...DUFFERIN.of(x, y)),
    b = lower(...SAPPERS.of(x, y)),
    p = Math.abs(DUFFERIN.of(x, y)[1] + DECK) + 0.01,
    q = Math.abs(SAPPERS.of(x, y)[1] - DECK) + 0.01;
  return (a * q + b * p) / (p + q);
};
const patch = (edge) => {
  const top = (p) => [...p, between(...p)],
    near = [SAPPERS.at(SAPPERS.long, edge), DUFFERIN.at(DUFFERIN.long, -edge)].map(top);
  return { bend: BEND.map(top), near };
};
export const CORNERS = (() => {
  const { bend, near } = patch(DECK),
    flat = [...bend, ...near],
    shut = ([x, y, z]) => [x, y, z, z],
    ring = [
      ...bend.map(([x, y, z]) => [x, y, z, Math.min(ground(x, y), z - 2)]),
      shut(bend.at(-1)),
      ...patch(DECK - 0.4).near.map(shut),
      shut(bend[0]),
    ],
    t = ShapeUtils.triangulateShape(
      flat.map((p) => new Vector2(p[0], p[1])),
      [],
    ).flatMap(([a, b, c]) => {
      const [i, j, l] = [a, b, c].map((k) => flat[k]);
      return (j[0] - i[0]) * (l[1] - i[1]) - (j[1] - i[1]) * (l[0] - i[0]) > 0 ? [a, b, c] : [a, c, b];
    });
  return floorOf(ring, between, { v: flat.flatMap((p) => [...p, 1.2]), t });
})();

/** The terrace of the Post Office: out from its wall over the quay, back to the house. It joins the walks of both bridges. */
const TOP = [upper(PIERS[0], -DECK), lower(GATE, DECK)],
  BACK = -11;
const terrace = (over) => (out, t) => {
  const [x0, y0] = DUFFERIN.at(PIERS[0] + out / 0.9547, -HALF + over),
    [x1, y1] = SAPPERS.at(GATE + out / 0.9179, HALF - over),
    x = mix(x0, x1, t),
    y = mix(y0, y1, t);
  return [x, y, apron(x, y)];
};
const apron = (x, y) => {
  const [s, out] = WALL.of(x, y),
    t = clamp(s / WALL.long, 0, 1),
    side = mix(upper(...DUFFERIN.of(...edgeOf(0, out))), lower(...SAPPERS.of(...edgeOf(1, out))), t);
  return Math.max(side, today(x, y) + 0.07);
};
const edgeOf = (k, out) => {
  const o = clamp(out, BACK, 0);
  return k ? SAPPERS.at(GATE + o / 0.9179, DECK) : DUFFERIN.at(PIERS[0] + o / 0.9547, -DECK);
};
export const TERRACE = (() => {
  const on = terrace(0.25),
    over = terrace(0.65),
    across = steps(0, 1, 1 / 16),
    back = steps(0, -BACK, 1).map((v) => -v),
    rows = back.map((o) => across.map((t) => [...on(o, t), -o])),
    ring = [
      ...across.map((t) => {
        const [x, y, z] = over(0, t);
        return [x, y, z, 66];
      }),
      ...back.map((o) => over(o, 1)).map((p) => [...p, p[2]]),
      ...[...across]
        .reverse()
        .map((t) => over(BACK, t))
        .map((p) => [...p, p[2]]),
      ...[...back]
        .reverse()
        .map((o) => over(o, 0))
        .map((p) => [...p, p[2]]),
    ];
  return floorOf(
    ring.filter(
      (p, k) => !k || Math.hypot(p[0] - ring[k - 1][0], p[1] - ring[k - 1][1]) > 1e-6 || p[3] !== ring[k - 1][3],
    ),
    apron,
    woven(rows),
  );
})();

/** What stops a walker: rows of [from, to, over the foot, height, foot]. */
const stop = ([ax, ay], [bx, by], low, high) => [ax, ay, bx, by, 0.01, high - low, low, -1].map(fix);
const block = (frame, a, b, p, q, low, high) => {
  const c = [
    [a, p],
    [b, p],
    [b, q],
    [a, q],
  ].map(([s, l]) => frame.at(s, l));
  return c.flatMap((e, k) => stop(e, c[(k + 1) % 4], low, high));
};
const along = (frame, level, left, a, b, low) => {
  const at = steps(a, b, 6);
  return at
    .slice(1)
    .flatMap((s, k) =>
      stop(frame.at(at[k], left), frame.at(s, left), low, Math.min(level(at[k], left), level(s, left)) - 0.4),
    );
};
export const UPPER_EDGES = [
  ...along(DUFFERIN, upper, HALF, 4, PIERS[0], 66),
  ...along(DUFFERIN, upper, HALF, PIERS[3], DUFFERIN.long, 63),
  ...along(DUFFERIN, upper, -HALF, PIERS[3], CORNER[0], 63),
  ...stop(DUFFERIN.at(PIERS[0], -HALF), DUFFERIN.at(PIERS[0], HALF), 64, 73),
  ...stop(DUFFERIN.at(PIERS[3], -HALF), DUFFERIN.at(PIERS[3], HALF), 63, 71.5),
  ...PIERS.slice(1, 3).flatMap((s) => block(DUFFERIN, s - 0.75, s + 0.75, -HALF - 0.4, HALF + 0.4, 60, 72)),
  ...BEND.slice(1).flatMap((p, k) => stop(BEND[k], p, 64, 71.9)),
  ...stop(DUFFERIN.at(PIERS[3], RAIL), DUFFERIN.at(DUFFERIN.long, RAIL), 72.3, 73.7),
];
export const LOWER_EDGES = [
  ...along(SAPPERS, lower, HALF, GATE, ARCH.from, 64),
  ...along(SAPPERS, lower, WALK, 0, ARCH.from, 63),
  ...along(SAPPERS, lower, HALF, ARCH.to, CORNER[1], 64),
  ...along(SAPPERS, lower, WALK, ARCH.to, SAPPERS.long, 64),
  ...[ARCH.from, ARCH.to].flatMap((s) => stop(SAPPERS.at(s, WALK), SAPPERS.at(s, HALF), 61, 67.4)),
];
export const TERRACE_EDGES = stop(WALL.at(0, 0), WALL.at(WALL.long, 0), 64, 73.8);

/** One side of a bridge as a wall that looks away from it. on() turns metres along the bridge into metres along the wall. */
const sideOf = (frame, left, a, b) => {
  const e = left > 0 ? 1 : -1,
    w = {
      a: frame.at(e > 0 ? b : a, left),
      way: frame.way.map((v) => -v * e),
      n: [-frame.way[1] * e, frame.way[0] * e],
      long: b - a,
    };
  return { ...w, on: (s) => (e > 0 ? b - s : s - a) };
};
/** A wall that stands across the bridge. face 1 looks east, -1 west. */
const cross = (frame, s, p, q, face) => {
  const from = face > 0 ? p : q,
    turn = face > 0 ? 1 : -1;
  return {
    a: frame.at(s, from),
    way: [-frame.way[1] * turn, frame.way[0] * turn],
    n: frame.way.map((v) => v * face),
    long: Math.abs(q - p),
  };
};
const poly = (d, w, ring, look, tone, out = 0) => {
  for (const t of ShapeUtils.triangulateShape(
    ring.map((p) => new Vector2(...p)),
    [],
  ))
    d.face(
      t.map((k) => spot(w, ...ring[k], out)),
      w.n,
      look,
      tone,
      t.map((k) => [ring[k][0], ring[k][1], w.long, 1]),
    );
};
/** The bare side of a bridge from its road down into the ground. */
const skirt = (d, frame, level, left, a, b, look = RUBBLE, tone = ROCK) => {
  const w = sideOf(frame, left, a, b),
    at = steps(a, b, 3);
  poly(
    d,
    w,
    [
      ...at.map((s) => [w.on(s), ground(...frame.at(s, left)) - 1.2]),
      ...[...at].reverse().map((s) => [w.on(s), level(s, left) + 0.02]),
    ],
    look,
    tone,
  );
};
/** A square stone post with a cap, from the ground up over the railing. */
const post = (d, frame, s, left, z0, z1, size, detail) => {
  const p = frame.at(s, left),
    turn = (Math.atan2(frame.way[1], frame.way[0]) * 180) / Math.PI,
    draw = pen(d.s, frameOf(turn, p));
  draw.turned(
    [0, 0],
    [
      [size / 2, z0],
      [size / 2, z1 - 0.3],
      [size / 2 + 0.14, z1 - 0.24],
      [size / 2 + 0.14, z1],
      [0.02, z1 + 0.24],
    ].filter((_, k) => detail || k !== 1),
    4,
    CUT,
    DRESSED,
    false,
  );
};
/** A slab along a bridge from one side to the other. */
const slab = (d, frame, level, [a, b], [p, q], [z0, z1], look, tone, each = 6) => {
  const at = steps(a, b, each),
    v = (s, left, z) => [...frame.at(s, left), level(s, left) + z],
    e = [-frame.way[1], frame.way[0], 0];
  at.slice(1).forEach((s, k) => {
    const r = at[k],
      f = [
        [r, 0],
        [s, 0],
      ];
    for (const [z, up] of [
      [z1, 1],
      [z0, -1],
    ])
      d.face([v(r, p, z), v(s, p, z), v(s, q, z), v(r, q, z)], [0, 0, up], look, tone, [
        [r, p, 99, 1],
        [s, p, 99, 1],
        [s, q, 99, 1],
        [r, q, 99, 1],
      ]);
    for (const [left, w] of [
      [p, p < q ? -1 : 1],
      [q, p < q ? 1 : -1],
    ])
      d.face(
        [v(r, left, z0), v(s, left, z0), v(s, left, z1), v(r, left, z1)],
        e.map((c) => c * w),
        look,
        tone,
        [
          [f[0][0], 0, 99, 1],
          [f[1][0], 0, 99, 1],
          [f[1][0], z1 - z0, 99, 1],
          [f[0][0], z1 - z0, 99, 1],
        ],
      );
  });
  for (const [s, w] of [
    [a, -1],
    [b, 1],
  ])
    d.face([v(s, p, z0), v(s, q, z0), v(s, q, z1), v(s, p, z1)], [frame.way[0] * w, frame.way[1] * w, 0], look, tone);
};
/** A flat bar in the plane of a side, from one place [s, z over the road] to another. */
const flat = (d, frame, level, left, [s0, z0], [s1, z1], wide, tone) => {
  const l = Math.hypot(s1 - s0, z1 - z0) || 1,
    ds = ((-(z1 - z0) / l) * wide) / 2,
    dz = (((s1 - s0) / l) * wide) / 2,
    v = (s, z) => [...frame.at(s, left), level(s, left) + z];
  d.face(
    [v(s0 - ds, z0 - dz), v(s1 - ds, z1 - dz), v(s1 + ds, z1 + dz), v(s0 + ds, z0 + dz)],
    [-frame.way[1] * Math.sign(left), frame.way[0] * Math.sign(left), 0],
    "bronze",
    tone,
  );
};
/** An iron railing: crossed laths between two rails, or upright ones, and a post every few metres. */
const railing = (d, frame, level, left, a, b, { crossed, high = 1.12, tone = IRON }, detail) => {
  slab(d, frame, level, [a, b], [left - 0.05, left + 0.05], [high - 0.07, high], "bronze", tone);
  slab(d, frame, level, [a, b], [left - 0.035, left + 0.035], [0.08, 0.15], "bronze", tone);
  const [low, top] = [0.12, high - 0.04],
    n = Math.max(1, Math.round((b - a) / 2.4));
  for (let k = 0; k <= n; k += 1)
    slab(
      d,
      frame,
      level,
      [clamp(a + ((b - a) * k) / n - 0.04, a, b - 0.08), clamp(a + ((b - a) * k) / n + 0.04, a + 0.08, b)],
      [left - 0.045, left + 0.045],
      [0, high + (detail ? 0.08 : 0)],
      "bronze",
      tone,
    );
  if (!detail) {
    for (let s = a + 0.4; s < b; s += 0.8) flat(d, frame, level, left, [s, low], [s, top], 0.17, tone);
    return;
  }
  if (!crossed) {
    for (let s = a + 0.08; s < b; s += 0.17) flat(d, frame, level, left, [s, low], [s, top], 0.035, tone);
    slab(d, frame, level, [a, b], [left - 0.03, left + 0.03], [0.82, 0.86], "bronze", tone);
    return;
  }
  for (let s = a; s < b - 0.1; s += 0.42)
    for (const e of [0, 1]) {
      const to = Math.min(b, s + 0.84),
        t = (to - s) / 0.84;
      flat(
        d,
        frame,
        level,
        left,
        e ? [s, top] : [s, low],
        e ? [to, mix(top, low, t)] : [to, mix(low, top, t)],
        0.045,
        tone,
      );
    }
};
/** A stone parapet with a coping. */
const parapet = (d, frame, level, left, a, b) => {
  slab(d, frame, level, [a, b], [left - 0.22, left + 0.22], [-0.3, 0.92], RUBBLE, ROCK, 4);
  slab(d, frame, level, [a, b], [left - 0.32, left + 0.32], [0.92, 1.1], CUT, DRESSED, 4);
};

/** Sappers' Bridge: one round of stone from bank to bank. */
export const sappers = (s, x, y, detail) => {
  const d = { ...penOf(s), s },
    L = SAPPERS.long,
    mid = (ARCH.from + ARCH.to) / 2,
    half = (ARCH.to - ARCH.from) / 2,
    crown = lower(mid, 0) - ARCH.under,
    rise = crown - ARCH.spring,
    R = (half * half + rise * rise) / (2 * rise),
    low = crown - R,
    n = detail ? 26 : 12,
    arc = (r, k) => {
      const top = Math.asin(half / R),
        t = -top + (2 * top * k) / n;
      return [mid + r * Math.sin(t), low + r * Math.cos(t)];
    };
  for (const left of [HALF, WALK]) {
    const w = sideOf(SAPPERS, left, 0, L),
      foot = (v) => [w.on(v), ground(...SAPPERS.at(v, left)) - 1.2],
      base = [
        ...steps(0, ARCH.from, 4).map(foot),
        ...Array.from({ length: n + 1 }, (_, k) => {
          const [v, z] = arc(R, k);
          return [w.on(v), z];
        }),
        ...steps(ARCH.to, L, 4).map(foot),
      ];
    poly(
      d,
      w,
      [
        ...base,
        ...steps(0, L, 4)
          .reverse()
          .map((v) => [w.on(v), lower(v, left) + 0.02]),
      ],
      RUBBLE,
      ROCK,
    );
    for (let k = 0; k < n; k += 1) {
      const out = R + (detail && k % 2 ? 0.62 : 0.72),
        at = [arc(R, k), arc(R, k + 1), arc(out, k + 1), arc(out, k)].map(([v, z]) => [
          w.on(v),
          Math.min(z, lower(clamp(v, 0, L), left) + 0.02),
        ]),
        shade = 0.9 + (0.2 * ((k * 7) % 5)) / 5;
      d.face(
        at.map(([u, z]) => spot(w, u, z, 0.05)),
        w.n,
        CUT,
        DRESSED.map((v) => v * shade),
        [
          [0, 0, 9, 1],
          [0.4, 0, 9, 1],
          [0.4, 0.3, 9, 1],
          [0, 0.3, 9, 1],
        ],
      );
    }
  }
  for (let k = 0; k < n; k += 1) {
    const [[a, z0], [b, z1]] = [arc(R, k), arc(R, k + 1)],
      m = [a + b - 2 * mid, z0 + z1 - 2 * low];
    d.face(
      [
        [...SAPPERS.at(a, WALK), z0],
        [...SAPPERS.at(b, WALK), z1],
        [...SAPPERS.at(b, HALF), z1],
        [...SAPPERS.at(a, HALF), z0],
      ],
      [-m[0] * SAPPERS.way[0], -m[0] * SAPPERS.way[1], -m[1]],
      RUBBLE,
      ROCK.map((v) => v * 0.9),
      [
        [0, (k * 28) / n, 99, 1],
        [0, ((k + 1) * 28) / n, 99, 1],
        [15.2, ((k + 1) * 28) / n, 99, 1],
        [15.2, (k * 28) / n, 99, 1],
      ],
    );
  }
  for (const [at, face] of [
    [ARCH.from, 1],
    [ARCH.to, -1],
  ])
    d.plate(cross(SAPPERS, at, WALK, HALF, face), 0, HALF - WALK, 60, ARCH.spring + 0.02, 0, RUBBLE, ROCK);
  if (detail)
    for (const left of [HALF, WALK])
      slab(d, SAPPERS, lower, [0, L], [left - 0.1, left + 0.14 * Math.sign(left)], [-0.42, -0.2], CUT, DRESSED);
  /** The walk in the south hangs on iron beside the stone, on posts over the banks and on short struts over the water. */
  slab(d, SAPPERS, lower, [0, L], [-HALF, WALK], [-0.22, -0.03], "boards", OAK);
  slab(d, SAPPERS, lower, [0, L], [-HALF, -HALF + 0.14], [-0.62, 0.02], "bronze", IRON);
  for (let v = 3.8; v < L - 1; v += 6) {
    const head = lower(v, -HALF) - 0.4,
      foot = ground(...SAPPERS.at(v, -HALF + 0.3)),
      wet = v > 29 && v < 51;
    slab(d, SAPPERS, lower, [v - 0.08, v + 0.08], [-HALF, WALK], [-0.5, -0.22], "bronze", IRON);
    if (head - foot < 1.2) continue;
    if (wet)
      s.bar(
        [...SAPPERS.at(v, WALK), head - 0.55],
        [...SAPPERS.at(v, -HALF + 0.9), head - 0.08],
        0.14,
        "bronze",
        [...SAPPERS.way, 0],
        0.14,
        IRON,
      );
    else {
      d.turned(
        SAPPERS.at(v, -HALF + 0.3),
        [
          [0.13, foot],
          [0.1, foot + 0.5],
          [0.1, head - 0.3],
          [0.18, head],
        ],
        detail ? 10 : 5,
        "bronze",
        IRON,
      );
      d.turned(
        SAPPERS.at(v, -HALF + 0.3),
        [
          [0.42, foot - 1],
          [0.38, foot + 0.3],
          [0.02, foot + 0.32],
        ],
        4,
        CUT,
        DRESSED,
        false,
      );
    }
  }
  railing(d, SAPPERS, lower, -RAIL, 0.6, L - 0.6, { crossed: false }, detail);
  railing(d, SAPPERS, lower, RAIL, GATE + 0.5, CORNER[1] - 0.6, { crossed: false }, detail);
  for (const v of [0.4, ARCH.to + 0.4, L - 0.4]) {
    const z = lower(v, -RAIL);
    post(
      d,
      SAPPERS,
      v,
      -RAIL,
      v === ARCH.to + 0.4 ? ground(...SAPPERS.at(v, -HALF)) - 1 : z - 0.8,
      z + 1.5,
      0.95,
      detail,
    );
  }
  post(d, SAPPERS, GATE, RAIL, 66, lower(GATE, RAIL) + 1.5, 0.95, detail);
};

/** Dufferin Bridge: three iron arches between stone piers, a wall of stone at each end. */
export const dufferin = (s, x, y, detail) => {
  const d = { ...penOf(s), s },
    L = DUFFERIN.long,
    D = DUFFERIN,
    n = detail ? 20 : 8,
    HIGH = 2.9;
  skirt(d, D, upper, HALF, 0, PIERS[0]);
  skirt(d, D, upper, HALF, PIERS[3], L);
  skirt(d, D, upper, -HALF, PIERS[3], L);
  skirt(d, D, upper, -HALF, PIERS[0] - 3, PIERS[0]);
  for (const [at, face] of [
    [PIERS[0], 1],
    [PIERS[3], -1],
  ])
    d.plate(cross(D, at, -HALF, HALF, face), 0, HALF * 2, 60, upper(at, 0) - 0.45, 0, RUBBLE, ROCK);
  for (const at of PIERS.slice(1, 3)) {
    for (const face of [1, -1])
      d.plate(cross(D, at + 0.7 * face, -HALF, HALF, face), 0, HALF * 2, 59.5, upper(at, 0) - 0.5, 0, RUBBLE, ROCK);
    if (detail)
      for (const face of [1, -1]) {
        const w = cross(D, at + 0.7 * face, -HALF, HALF, face),
          z = upper(at, 0) - 4.5;
        d.block(w, 0, HALF * 2, z - 0.3, z, 0, 0.16, CUT, DRESSED, { sides: false, top: true, under: true });
      }
  }
  for (const at of PIERS)
    for (const left of [RAIL + 0.12, -RAIL - 0.12]) {
      const foot = at === PIERS[1] || at === PIERS[2] ? 59.5 : ground(...D.at(at, left)) - 1.5,
        z = upper(at, left),
        wide = at === PIERS[3] ? 1.5 : 1.15;
      post(d, D, at, left, Math.min(foot, z - 1), z + (at === PIERS[3] ? 1.7 : 1.45), wide, detail);
      if (detail)
        for (const over of [-4.6, -1.05]) {
          const draw = pen(s, frameOf((Math.atan2(D.way[1], D.way[0]) * 180) / Math.PI, D.at(at, left)));
          draw.turned(
            [0, 0],
            [
              [wide / 2, z + over],
              [wide / 2 + 0.1, z + over + 0.06],
              [wide / 2 + 0.1, z + over + 0.24],
              [wide / 2, z + over + 0.32],
            ],
            4,
            CUT,
            DRESSED,
            false,
          );
        }
    }
  slab(d, D, upper, [PIERS[0], PIERS[3]], [-HALF + 0.1, HALF - 0.1], [-0.42, -0.04], "boards", OAK);
  if (detail)
    for (let v = PIERS[0] + 1.4; v < PIERS[3]; v += 1.45)
      slab(d, D, upper, [v - 0.09, v + 0.09], [-HALF + 0.2, HALF - 0.2], [-0.72, -0.42], "bronze", DARK);
  PIERS.slice(1).forEach((to, k) => {
    const from = PIERS[k],
      [a, b] = [from + 0.7, to - 0.7],
      mid = (a + b) / 2,
      half = (b - a) / 2,
      crown = upper(mid, 0) - 1.5,
      R = (half * half + HIGH * HIGH) / (2 * HIGH),
      low = crown - R,
      top = Math.asin(half / R),
      arc = (r, q) => {
        const t = -top + (2 * top * q) / n;
        return [mid + r * Math.sin(t), low + r * Math.cos(t)];
      },
      ribs = detail ? [HALF, 4.5, 0, -4.5, -HALF] : [HALF, 0, -HALF];
    for (const left of ribs) {
      const outer = Math.abs(left) === HALF,
        w = sideOf(D, left || 0.001, a, b),
        tone = outer ? PAINT : DARK;
      for (let q = 0; q < n; q += 1) {
        const [p, r, t, e] = [arc(R, q), arc(R, q + 1), arc(R + 0.42, q + 1), arc(R + 0.42, q)].map(([v, z]) => [
          clamp(v, a, b),
          z,
        ]);
        d.face(
          [p, r, t, e].map(([v, z]) => spot(w, w.on(v), z, 0)),
          w.n,
          "bronze",
          tone,
        );
        for (const [[u, z], [v, h], up] of [[p, r, -1], ...(detail && outer ? [[e, t, 1]] : [])])
          d.face(
            [
              [...D.at(u, left - 0.16), z],
              [...D.at(v, left - 0.16), h],
              [...D.at(v, left + 0.16), h],
              [...D.at(u, left + 0.16), z],
            ],
            [0, 0, up],
            "bronze",
            tone,
          );
      }
      if (!outer) continue;
      /** Between the arch and the road: a beam, uprights, and rings that get smaller towards the crown. */
      const over = (v) => {
        const u = clamp(v, a, b) - mid;
        return low + Math.sqrt((R + 0.42) ** 2 - u * u) - upper(v, left);
      };
      slab(d, D, upper, [a, b], [left - 0.1, left + 0.1], [-1.04, -0.9], "bronze", PAINT);
      for (let v = a + 0.35; v < b; v += detail ? 0.7 : 1.4)
        if (over(v) < -1.12) flat(d, D, upper, left, [v, over(v)], [v, -1.0], detail ? 0.07 : 0.16, PAINT);
      if (!detail) continue;
      for (const e of [-1, 1])
        for (let u = 0; ; ) {
          let r = 0.1;
          for (let q = 0; q < 14; q += 1) {
            const v = mid + e * (half - u - r),
              tall = -1.04 - over(v);
            r = Math.min(tall / 2, r + (tall / 2 - r) * 0.6);
          }
          if (r < 0.2 || u + r > half) break;
          const v = mid + e * (half - u - r),
            z = -1.04 - r,
            ring = (q) => [
              v + Math.cos((q / 14) * Math.PI * 2) * (r - 0.05),
              z + Math.sin((q / 14) * Math.PI * 2) * (r - 0.05),
            ];
          for (let q = 0; q < 14; q += 1)
            flat(d, D, upper, left + 0.02 * Math.sign(left), ring(q), ring(q + 1), 0.1, PAINT);
          u += 2 * r;
        }
    }
    for (const left of [HALF, -HALF]) {
      const e = Math.sign(left);
      if (detail)
        for (let v = a + 0.2; v < b; v += 0.4) {
          flat(d, D, upper, left, [v, -0.92], [v + 0.2, -0.3], 0.06, PAINT);
          flat(d, D, upper, left, [v + 0.2, -0.3], [v + 0.4, -0.92], 0.06, PAINT);
        }
      slab(
        d,
        D,
        upper,
        [a, b],
        [left - 0.1 * e, left + 0.26 * e],
        [-0.32, 0.06],
        "bronze",
        PAINT.map((v) => v * 1.12),
      );
      railing(d, D, upper, RAIL * e, a, b, { crossed: true, tone: PAINT.map((v) => v * 0.8) }, detail);
    }
  });
  railing(d, D, upper, RAIL, 3, PIERS[0] - 0.7, { crossed: true, tone: PAINT.map((v) => v * 0.8) }, detail);
  for (const v of [2.6, 12.8]) post(d, D, v, RAIL, upper(v, RAIL) - 1.5, upper(v, RAIL) + 1.4, 0.9, detail);
  parapet(d, D, upper, RAIL, PIERS[3] + 0.7, L);
  parapet(d, D, upper, -RAIL, PIERS[3] + 0.7, CORNER[0]);
  post(d, D, L - 0.2, RAIL, upper(L, RAIL) - 1, upper(L, RAIL) + 1.6, 1.1, detail);
  corner(d, detail);
};
/** The low round wall between the bridges, with a drum of stone at both ends and a larger one in the middle that carries the lamp. */
const corner = (d, detail) => {
  const line = detail ? BEND : BEND.filter((_, k) => k % 3 === 0),
    foot = Math.min(...BEND.map((p) => ground(...p))) - 1.4,
    out = line.map((p, k) => {
      const [a, b] = [line[Math.max(0, k - 1)], line[Math.min(line.length - 1, k + 1)]],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [(b[1] - a[1]) / l, (a[0] - b[0]) / l];
    });
  let far = 0;
  line.slice(1).forEach((q, k) => {
    const p = line[k],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]),
      n = [out[k], out[k + 1]],
      top = [between(...p), between(...q)],
      at = (e, off, z) => [(e ? q : p)[0] + n[e][0] * off, (e ? q : p)[1] + n[e][1] * off, z],
      m = [n[0][0] + n[1][0], n[0][1] + n[1][1], 0];
    for (const [off, w] of [
      [-0.24, -1],
      [0.24, 1],
    ])
      d.face(
        [at(0, off, foot), at(1, off, foot), at(1, off, top[1] + 0.92), at(0, off, top[0] + 0.92)],
        m.map((v) => v * w),
        RUBBLE,
        ROCK,
        [
          [far, 0, 99, 1],
          [far + l, 0, 99, 1],
          [far + l, top[1] + 0.92 - foot, 99, 1],
          [far, top[0] + 0.92 - foot, 99, 1],
        ],
      );
    for (const [off, w] of [
      [-0.36, -1],
      [0.36, 1],
    ])
      d.face(
        [at(0, off, top[0] + 0.92), at(1, off, top[1] + 0.92), at(1, off, top[1] + 1.1), at(0, off, top[0] + 1.1)],
        m.map((v) => v * w),
        CUT,
        DRESSED,
      );
    for (const [z, w] of [
      [1.1, 1],
      [0.92, -1],
    ])
      d.face(
        [at(0, -0.36, top[0] + z), at(1, -0.36, top[1] + z), at(1, 0.36, top[1] + z), at(0, 0.36, top[0] + z)],
        [0, 0, w],
        CUT,
        DRESSED,
      );
    far += l;
  });
  for (const [p, r, high] of [
    [BEND[0], 0.62, 1.55],
    [BEND[6], 0.82, 1.95],
    [BEND[12], 0.62, 1.55],
  ]) {
    const z = between(...p);
    d.turned(
      p,
      [
        [r, foot],
        [r, z + high - 0.55],
        [r + 0.16, z + high - 0.45],
        [r + 0.16, z + high - 0.2],
        [r * 0.75, z + high],
        [0.02, z + high + 0.08],
      ].filter((_, k) => detail || k % 2 === 0 || k === 5),
      detail ? 18 : 8,
      CUT,
      DRESSED,
    );
  }
};

/** The wall under the terrace with its vaults, and the railing on it. */
export const wallOf = (s, detail) => {
  const d = { ...penOf(s), s },
    L = WALL.long,
    w = { a: WALL.at(L, 0), way: WALL.way.map((v) => -v), n: [-WALL.way[1], WALL.way[0]], long: L },
    on = (v) => L - v,
    level = (v) => mix(TOP[0], TOP[1], clamp(v, 0, L) / L),
    style = { look: RUBBLE, tone: ROCK, trim: DRESSED, red: DRESSED, sash: [0.08, 0.07, 0.06], deep: 0.55 },
    foot = 65.4,
    top = Math.min(...TOP) - 0.5,
    frame = WALL;
  const open = (v, more) => ({ mid: on(v), half: 1.15, from: 68.4, spring: 70.5, rise: 1.15, rim: 0.4, ...more });
  storey(
    d,
    w,
    [0, L, foot, top],
    [
      open(10.5),
      open(14.4),
      open(19.6, { from: 67.2, half: 1.5, rise: 1.5, look: "arch:1", tone: [0.16, 0.11, 0.07] }),
      open(24.8),
      open(28.7),
    ],
    style,
    detail,
  );
  const up = (v) => level(v);
  slab(d, frame, up, [0, L], [-0.6, 0.3], [-0.52, 0.03], CUT, DRESSED);
  const rail = (v) => up(v) + 0.03;
  railing(d, frame, rail, 0.02, 0.6, L - 0.6, { crossed: false, high: 1.05 }, detail);
};
