/**
 * The three leaning forms on the Bank of Canada Plaza, 2017, by Perkins+Will. North: the way into the museum, a stone roof on a lit glass front to Bank Street, a mirror with a pattern of triangles to Wellington Street, a planted slope behind. South and east: planted slopes with stone steps.
 * Corners from the laser scan, metres on the map and metres over BASE; materials from photos on Wikimedia Commons (Entrance (34149587394).jpg, Bank of Canada Museum (52306156820).jpg, The Bank of Canada Museum (Ottawa), view from the top.jpg).
 */
import { letters } from "./extras.mjs";
import { frameOf, pen } from "./classic.mjs";
import { cross, unit } from "./sheet.mjs";
import { word } from "./word.mjs";

const BASE = 72;
const GRANITE = [0.19, 0.19, 0.195],
  BLACK = [0.045, 0.045, 0.05],
  FIN = [0.05, 0.036, 0.028],
  GREEN = [0.085, 0.15, 0.04],
  PURPLE = [0.11, 0.03, 0.17],
  FLOOR = 0.6;
const minus = (a, b) => a.map((v, k) => v - b[k]),
  mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t),
  long = (a, b) => Math.hypot(...minus(b, a));
/** The corners of the slopes: the foot on the plaza first, then the high side. */
const NORTH = [
  [-448.4, 86, 0.62],
  [-424, 81, 0.62],
  [-403.2, 77.6, 0.62],
  [-403.4, 79.4, 1.2],
  [-418.8, 102.4, 7.2],
  [-450.4, 87.3, 0.8],
];
const SOUTH = [
    [-411, 60, 0.62],
    [-384.4, 56.2, 0.7],
    [-405.5, 47.2, 4.4],
  ],
  EAST = [
    [-397, 92, 0.62],
    [-394.5, 70.5, 0.62],
    [-387, 73.6, 3.9],
    [-390.8, 97.6, 2.3],
  ];
export const FORMS = { north: NORTH, south: SOUTH, east: EAST };
export const plaza = (s, x, y, detail) => {
  const d = pen(s, frameOf(0, [0, 0])),
    up = [0, 0, 1];
  /** A flat face with stone laid along its first edge. */
  const sheet1 = (p, n, look, tone, pane = false) => {
    const way = unit(minus(p[1], p[0])),
      rise = unit(
        minus(
          minus(p.at(-1), p[0]),
          way.map((v) => v * minus(p.at(-1), p[0]).reduce((t, c, k) => t + c * way[k], 0)),
        ),
      ),
      flat = p.map((q) => {
        const r = minus(q, p[0]);
        return [r.reduce((t, c, k) => t + c * way[k], 0), r.reduce((t, c, k) => t + c * rise[k], 0)];
      }),
      wide = long(p[0], p[1]),
      tall = Math.max(...flat.map((f) => f[1]));
    d.face(
      p,
      n,
      look,
      tone,
      flat.map(([u, v]) => [u, v, wide, pane ? tall : 1]),
    );
  };
  const plant = (p, seed, most) => {
    let q = seed;
    const r = () => {
        q = (q * 16807) % 2147483647;
        return q / 2147483647;
      },
      box = [0, 1].map((k) => [Math.min(...p.map((c) => c[k])), Math.max(...p.map((c) => c[k]))]),
      n = unit(cross(minus(p[1], p[0]), minus(p[2], p[0]))),
      z = (u, v) => p[0][2] - ((u - p[0][0]) * n[0] + (v - p[0][1]) * n[1]) / n[2];
    const inside = (u, v) => {
      let on = false;
      p.forEach(([ax, ay], k) => {
        const [bx, by] = p[(k + 1) % p.length];
        if (ay > v !== by > v && u < ((bx - ax) * (v - ay)) / (by - ay) + ax) on = !on;
      });
      return on;
    };
    for (let k = 0, left = most; k < most * 14 && left > 0; k += 1) {
      const u = box[0][0] + r() * (box[0][1] - box[0][0]),
        v = box[1][0] + r() * (box[1][1] - box[1][0]),
        size = 0.4 + r() * 0.5,
        t = r();
      if (
        ![
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].every(([a, b]) => inside(u + a * size, v + b * size))
      )
        continue;
      left -= 1;
      const f = z(u, v);
      d.turned(
        [u, v],
        [
          [size * 0.8, f - 0.3],
          [size, f + size * 0.35],
          [size * 0.62, f + size * 0.8],
          [0.01, f + size * 0.95],
        ],
        7,
        "grass",
        t < 0.7 ? [0.035 + t * 0.03, 0.075 + t * 0.05, 0.022] : t < 0.88 ? [0.075, 0.12, 0.035] : [0.1, 0.035, 0.04],
      );
    }
  };
  const slope = (p, steps, seed) => {
    sheet1(p, up, "grass", GREEN);
    if (!detail) return;
    const [a, b] = p,
      rest = p.slice(2),
      far = Math.max(
        ...rest.map(
          (q) =>
            Math.abs((b[0] - a[0]) * (a[1] - q[1]) - (a[0] - q[0]) * (b[1] - a[1])) /
            Math.hypot(b[0] - a[0], b[1] - a[1]),
        ),
      );
    for (let k = 0; k < steps; k += 1) {
      const t = (0.05 + k * 0.85) / far,
        [q, r] = [mix(a, p.at(-1), t), mix(b, p[2], t)];
      s.bar(
        [q[0], q[1], q[2] + 0.12],
        [r[0], r[1], r[2] + 0.12],
        0.62,
        "masonry:3",
        up,
        0.34,
        GRANITE.map((v) => v * 1.5),
      );
    }
    plant(p, seed, 60);
  };
  /** The stone or glass sides of a slope, from its edge down into the ground. */
  const side = (a, b, look, tone) => {
    const n = unit([b[1] - a[1], a[0] - b[0], 0]);
    d.face([[a[0], a[1], -2], [b[0], b[1], -2], b, a], n, look, tone, [
      [0, -2, long(a, b), 1],
      [long(a, b), -2, long(a, b), 1],
      [long(a, b), b[2], long(a, b), 1],
      [0, a[2], long(a, b), 1],
    ]);
  };
  slope([NORTH[0], NORTH[2], NORTH[4], NORTH[5]], 2, 11);
  d.face([NORTH[2], NORTH[3], NORTH[4]], [0.3, 0.2, 1], "masonry:3", GRANITE);
  slope(SOUTH, 3, 23);
  slope(EAST, 3, 37);
  for (const [p, on] of [
    [SOUTH, [1, 2]],
    [EAST, [1, 2, 3]],
  ])
    for (const k of on) {
      const a = p[k],
        b = p[(k + 1) % p.length];
      side(
        a,
        b,
        "masonry:3",
        GRANITE.map((v) => v * 0.7),
      );
      s.bar([a[0], a[1], a[2] + 0.06], [b[0], b[1], b[2] + 0.06], 0.7, "masonry:3", up, 0.5, GRANITE);
    }
  const [E, TOP, W] = [NORTH[3], NORTH[4], NORTH[5]],
    P1 = [-417.1, 106.9, 0.95],
    P2 = [-450.6, 88.6, 0.9],
    mirror = unit([-0.43, 0.8, 0.35]);
  sheet1([P1, P2, W, TOP], mirror, "frit", undefined, true);
  s.bar([W[0], W[1], W[2] + 0.1], [TOP[0], TOP[1], TOP[2] + 0.1], 0.3, "bronze", up, 0.3, FIN);
  side(P1, P2, "masonry:3", BLACK);
  s.bar([P1[0], P1[1], P1[2]], [P2[0], P2[1], P2[2]], 0.7, "masonry:3", up, 0.16, BLACK);
  s.bar([-417.0, 107.0, -1], [-418.9, 102.2, 8.0], 0.42, "bronze", [0.88, 0.48, 0], 0.95, FIN);
  const n = [0.878, 0.479, 0],
    A = [-417.1, 104.3, 7.15],
    B = [-402.6, 77.7, 1.15],
    down = ([a, b, c], v, out = 0) => [a + n[0] * out, b + n[1] * out, c - v],
    back = -1.5,
    edge = 1;
  sheet1(
    [down(A, edge), down(B, edge), B, A],
    n,
    "masonry:3",
    GRANITE.map((v) => v * 1.25),
  );
  for (const t of [
    [A, B, E],
    [A, E, TOP],
  ])
    d.face(t, up, "masonry:3", GRANITE);
  d.face([down(A, edge), down(B, edge), down(B, edge, back), down(A, edge, back)], [0, 0, -1], "masonry:3", GRANITE);
  const reach = 0.955,
    G0 = down(mix(A, B, 0.02), edge, back),
    G1 = down(mix(A, B, reach), edge, back),
    wide = long(G0, G1),
    glass = [[G0[0], G0[1], -1.5], [G1[0], G1[1], -1.5], G1, G0];
  d.face(glass, n, "curtain:2", undefined, [
    [0, -1.5, wide, 7],
    [wide, -1.5, wide, 7],
    [wide, G1[2], wide, 7],
    [0, G0[2], wide, 7],
  ]);
  const foot = [-417.1, 106.7, -1.5],
    turn = unit([foot[1] - G0[1], G0[0] - foot[0], 0]);
  d.face([[G0[0], G0[1], -1.5], foot, TOP], turn[0] > 0 ? turn : turn.map((v) => -v), "curtain:2", undefined, [
    [0, -1.5, 3.4, 7],
    [3.4, -1.5, 3.4, 7],
    [0.6, TOP[2], 3.4, 7],
  ]);
  const on = (t, z, out = 0.1) => {
      const p = mix(G0, G1, t);
      return [p[0] + n[0] * out, p[1] + n[1] * out, z];
    },
    over = (t) => mix(G0, G1, t)[2];
  s.bar(on(0, FLOOR + 0.05), on(1, FLOOR + 0.05), 0.2, "bronze", up, 0.2, FIN);
  if (detail)
    for (let k = 1; k < 13; k += 1) s.bar(on(k / 13, FLOOR), on(k / 13, over(k / 13)), 0.08, "bronze", n, 0.16, FIN);
  const under = (p, high) =>
    p.flatMap(([u, z], k) => {
      const [v, w] = p[(k + 1) % p.length],
        a = high(u) - z,
        b = high(v) - w,
        t = a / (a - b);
      return [...(a >= 0 ? [[u, z]] : []), ...(a >= 0 !== b >= 0 ? [[u + (v - u) * t, z + (w - z) * t]] : [])];
    });
  for (const z of [1.9, 0.3, -1.3]) {
    const band = under(
        [
          [0.4, z + 0.04],
          [wide - 0.5, z + wide * 0.1],
          [wide - 0.5, z + wide * 0.1 + 0.72],
          [0.4, z + 0.76],
        ],
        (u) => over(1 - u / wide) - 0.12,
      ),
      p = under(
        band.map(([u, v]) => [u, -v]),
        () => -FLOOR - 0.12,
      ).map(([u, v]) => on(1 - u / wide, -v, 0.2));
    d.face(
      p,
      n,
      "flat",
      PURPLE,
      p.map((_, k) => [k, 0, 1e6, 0]),
    );
  }
  const door = [0.52, 0.605],
    [p, q] = door.map((t) => on(t, FLOOR, 0.3));
  d.face([p, q, [q[0], q[1], FLOOR + 2.15], [p[0], p[1], FLOOR + 2.15]], n, "curtain:2", undefined, [
    [0, 0, 2.4, 2],
    [2.4, 0, 2.4, 2],
    [2.4, 2.1, 2.4, 2],
    [0, 2.1, 2.4, 2],
  ]);
  s.bar([p[0], p[1], FLOOR + 2.25], [q[0], q[1], FLOOR + 2.25], 0.7, "bronze", up, 0.22, FIN);
  for (const c of [p, mix(p, q, 0.5), q])
    s.bar([c[0], c[1], FLOOR], [c[0], c[1], FLOOR + 2.15], 0.1, "bronze", n, 0.3, FIN);
  if (detail) {
    const face = (Math.atan2(n[1], n[0]) * 180) / Math.PI,
      WHITE = [0.85, 0.84, 0.82],
      wideOf = (text, high) => {
        const u = word(text, high).points.map((c) => c[0]);
        return Math.max(...u) - Math.min(...u);
      };
    const say = (text, x, z, high) =>
      letters(
        s,
        { at: on(1 - x / wide, 0, 0.24).slice(0, 2), face, from: z, out: 0.03, look: "boards", tone: WHITE },
        word(text, high),
        detail,
      );
    ["BANK OF", "CANADA", "MUSEUM", "MUSEE DE", "LA BANQUE", "DU CANADA"].forEach((text, k) =>
      say(text, 23.2 + wideOf(text, 0.32) / 2, 4.2 - k * 0.43 - (k > 2 ? 0.12 : 0), 0.32),
    );
    const x = 23.2 + wideOf("MUS", 0.32) + wideOf("E", 0.32) * 0.62,
      z = 4.2 - 3 * 0.43 - 0.12 + 0.36;
    s.bar(
      on(1 - (x - 0.04) / wide, z, 0.27),
      on(1 - (x + 0.05) / wide, z + 0.08, 0.27),
      0.04,
      "boards",
      n,
      0.03,
      WHITE,
    );
    say("30", wide * (1 - 0.5625), 3.0, 0.4);
  }
};
