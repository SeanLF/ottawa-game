// @ts-nocheck
/** Strathcona's Folly, Stephen Brathwaite. OSM node 5772089233 (1992),
 * https://www.openstreetmap.org/node/5772089233; City art search/strathconas-folly
 * lists 1995, collection 1992-0012. Place converted with frame.ts/bent.ts.
 * Proportions from SimonP, CC BY-SA 3.0, Wikimedia File:Strathcona ruins.jpg,
 * local bank/ref-folly.jpg; reference only, never a texture.
 * Unseen rear layout, orientation and exact dimensions are guesses. The face is
 * invented. Ground from cached t34_14_6; interpretation, not a survey.
 */
import { frameOf, pen } from "./classic.ts";
import { standing } from "./standing.ts";
export const PLACE = [1844.35, 773.63] as const;
const FRAME = frameOf(0, PLACE),
  rect = (a, b, c, d) => [
    [a, b],
    [c, b],
    [c, d],
    [a, d],
  ];
const curve = (length, height, steps = 32) =>
  Array.from({ length: steps + 1 }, (_, k) => [(length * k) / steps, height(k / steps)]);
const FRONT = [
  { a: [-6, -5], b: [2, -5], tops: curve(8, (t) => 1.1 + 1.5 * (1 - t) ** 5 + 1.7 * t ** 6), holes: [[6.55, 7.25]] },
  { a: [3.5, -5], b: [7, -5], tops: curve(3.5, (t) => 0.55 + 2.45 * (1 - t) ** 2.4), holes: [[0.65, 1.35]] },
];
const SIDES = [
  { a: [-6, -5], b: [-6, 3.5], tops: curve(8.5, (t) => 0.55 + 0.25 * (1 - t) ** 2) },
  {
    a: [-6, 3.5],
    b: [-2, 3.5],
    tops: [
      [0, 0.5],
      [4, 0.5],
    ],
  },
];
const SLABS = [
  { a: [-4, 0], b: [-1, 0], tops: curve(3, (t) => 2.65 - 1.9 * t ** 0.65) },
  { a: [-4, 0], b: [-4, 2.5], tops: curve(2.5, (t) => 2.65 - 0.55 * Math.sin(t * Math.PI)) },
  { a: [-0.5, 1], b: [1, 1], tops: curve(1.5, (t) => 0.5 + 1.2 * t * t) },
];
const POSTS = [
  [-0.2, -1, 3.45, 0.29],
  [2, -1, 3.45, 0.29],
  [-3, 3, 2.25, 0.23],
  [-0.7, 3, 2.25, 0.23],
  [-5, 2, 2.8, 0.2],
  [-5, 4, 3.1, 0.22],
  [-2, 1, 1.95, 0.22],
  [0.5, 3.5, 2.55, 0.19],
  [3, 2, 1.6, 0.26],
  [4.5, 3, 2.3, 0.23],
];
const footprint = ({ a, b }, half = 0.31) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    n = [((b[1] - a[1]) / l) * half, ((a[0] - b[0]) / l) * half];
  return [
    [a[0] + n[0], a[1] + n[1]],
    [b[0] + n[0], b[1] + n[1]],
    [b[0] - n[0], b[1] - n[1]],
    [a[0] - n[0], a[1] - n[1]],
  ]
    .map(FRAME.place)
    .map((p) => p.slice(0, 2));
};
export const WALLS = [...FRONT, ...SIDES, ...SLABS].map((w) => footprint(w));
WALLS.push(
  ...POSTS.map(([x, y, , r]) =>
    rect(x - r - 0.12, y - r - 0.12, x + r + 0.12, y + r + 0.12)
      .map(FRAME.place)
      .map((p) => p.slice(0, 2)),
  ),
  footprint({ a: [-3, -2.7], b: [-1.3, -2.7] }, 0.4),
);
export const folly = (s, x, y, detail) => {
  const d = pen(s, FRAME),
    pale = [0.58, 0.58, 0.53],
    mortar = [0.32, 0.33, 0.29];
  const bar = (a, b, w, h = w, tone = pale, look = "concrete") =>
    s.bar(FRAME.place(a), FRAME.place(b), w, look, [0, 0, 1], h, tone);
  const sand = Array.from({ length: 40 }, (_, k) => {
    const t = (k * Math.PI) / 20;
    return [
      (0.96 + 0.025 * Math.sin(k * 2.7)) * 9 * Math.cos(t) + 0.5,
      (0.97 + 0.025 * Math.sin(k * 1.9)) * 7 * Math.sin(t) - 0.4,
    ];
  });
  d.lid(sand, 0.025, "floor", [0.59, 0.53, 0.41]);
  // A thin irregular outer skirt drops into the grass, softening the sand boundary.
  sand.forEach((p, k) => {
    const q = sand[(k + 1) % sand.length],
      out = (v) => [0.5 + (v[0] - 0.5) * 1.035, -0.4 + (v[1] + 0.4) * 1.035, 0];
    d.face([[...p, 0.025], [...q, 0.025], out(q), out(p)], [0, 0, 1], "floor", [0.49, 0.48, 0.35]);
  });
  const high = (tops, u) => {
    const k = Math.max(
      1,
      tops.findIndex((p) => p[0] >= u),
    );
    const [a, b] = [tops[k - 1], tops[k]];
    return a[1] + ((b[1] - a[1]) * (u - a[0])) / (b[0] - a[0]);
  };
  let seed = 92;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (const w of [...FRONT, ...SIDES, ...SLABS]) {
    const { a, b, tops, holes = [] } = w,
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      way = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
      n = [way[1], -way[0]],
      at = (u, z) => [a[0] + way[0] * u, a[1] + way[1] * u, z];
    const cuts = [0, ...holes.flat(), l];
    for (let k = 1; k < cuts.length; k++) {
      const u = cuts[k - 1],
        v = cuts[k],
        over = holes.some(([p, q]) => u >= p && v <= q),
        profile = [
          [u, high(tops, u)],
          ...tops.filter((p, k) => p[0] > u && p[0] < v && (detail || k % 4 === 0)),
          [v, high(tops, v)],
        ].map(([p, z]) => [p - u, z]);
      standing(d, at(u, 0), at(v, 0), 0.27, profile, {
        foot: over ? 0.8 : 0,
        look: "concrete",
        tone: SLABS.includes(w) ? pale : mortar,
      });
      if (over) bar(at(u - 0.15, 0.89), at(v + 0.15, 0.89), 0.65, 0.22);
    }
    if (SLABS.includes(w)) continue;
    if (detail)
      for (const side of [-1, 1]) {
        let z = 0.02;
        while (z < 3) {
          const height = 0.12 + random() * 0.23;
          let u = 0;
          while (u < l - 0.01) {
            const end = Math.min(l, u + 0.2 + random() * 0.6),
              top = Math.min(z + height - 0.015, high(tops, u), high(tops, end));
            if (top > z + 0.04 && !holes.some(([p, q]) => end > p - 0.12 && u < q + 0.12 && z < 1.02)) {
              const gray = random(),
                tone = [0.36 + gray * 0.2, 0.37 + gray * 0.18, 0.32 + gray * 0.16],
                out = 0.29 + random() * 0.03;
              const low = z + random() * 0.025,
                head = Math.max(low + 0.035, top - random() * 0.025),
                chip = 0.012 + random() * 0.025;
              const outline = [
                [u + 0.008 + chip, low],
                [end - 0.008 - chip, low],
                [end - 0.008, low + chip],
                [end - 0.008, head - chip],
                [end - 0.008 - chip, head],
                [u + 0.008 + chip, head],
                [u + 0.008, head - chip],
                [u + 0.008, low + chip],
              ];
              const point = ([v, h], depth) => [
                a[0] + way[0] * v + n[0] * side * depth,
                a[1] + way[1] * v + n[1] * side * depth,
                h,
              ];
              d.face(
                outline.map((p) => point(p, out)),
                [n[0] * side, n[1] * side, 0],
                "granite",
                tone,
              );
              outline.forEach((p, k) => {
                const q = outline[(k + 1) % outline.length];
                d.face(
                  [point(p, 0.265), point(q, 0.265), point(q, out), point(p, out)],
                  [n[0] * side, n[1] * side, 1],
                  "granite",
                  tone,
                );
              });
            }
            u = end;
          }
          z += height;
        }
      }
  }
  // Exposed sawn concrete edge on the tall right fragment.
  bar([3.5, -5, 0], [3.5, -5, 3], 0.57, 0.2);
  // Round coping on corner piers and the low left wall.
  for (const [u, h] of [
    [-6, 2.6],
    [2, 2.8],
    [3.5, 2.9],
  ]) {
    d.turned(
      [u, -5],
      [
        [0.3, h - 0.08],
        [0.36, h],
        [0.36, h + 0.1],
        [0.29, h + 0.18],
        [0, h + 0.18],
      ],
      detail ? 16 : 6,
      "granite",
      pale,
    );
  }
  for (let k = 0; k < 8; k++) bar([-6, -4.6 + k, 0.78], [-6, -3.65 + k, 0.78], 0.55, 0.22);
  for (let k = 0; k < POSTS.length; k++) {
    const [a, b, h, r] = POSTS[k];
    d.turned(
      [a, b],
      [
        [r * 1.3, 0],
        [r * 1.3, 0.15],
        [r, 0.24],
        [r * 0.92, h - 0.12],
        [r * 1.08, h - 0.12],
        [r * 1.08, h],
        [0, h],
      ],
      detail ? 20 : 6,
      "concrete",
      pale,
    );
    if (k === 4 || k === 5) bar([a - 0.32, b, h + 0.08], [a + 0.32, b, h + 0.08], 0.64, 0.16);
  }
  bar([-0.65, -1, 3.55], [2.45, -1, 3.55], 0.65, 0.3);
  bar([-0.72, -1, 3.75], [2.52, -1, 3.75], 0.8, 0.12);
  // Raised frame, invented face and paired volutes; face points towards the entrance.
  bar([0.25, -1, 4.23], [1.55, -1, 4.23], 0.3, 0.95, [0.4, 0.41, 0.37]);
  for (const u of [0.2, 1.6]) bar([u, -1, 3.85], [u, -1, 4.9], 0.18);
  bar([0.12, -1, 4.9], [1.68, -1, 4.9], 0.24, 0.14);
  if (detail) {
    d.turned(
      [0.9, -1.22],
      [
        [0, 4.04],
        [0.22, 4.1],
        [0.28, 4.45],
        [0.19, 4.7],
        [0, 4.76],
      ],
      16,
      "granite",
      pale,
    );
    bar([0.65, -1.48, 4.5], [1.15, -1.48, 4.5], 0.12, 0.08);
    bar([0.9, -1.5, 4.47], [0.9, -1.58, 4.23], 0.1, 0.13);
    bar([0.77, -1.49, 4.14], [1.03, -1.49, 4.14], 0.1, 0.06);
    for (const u of [-0.05, 1.85])
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2,
          b = ((k + 1) / 12) * Math.PI * 2;
        bar(
          [u + 0.17 * Math.cos(a), -1, 4.06 + 0.23 * Math.sin(a)],
          [u + 0.17 * Math.cos(b), -1, 4.06 + 0.23 * Math.sin(b)],
          0.1,
        );
      }
  }
  // Semicircular rear arch, supported by posts 2 and 3, with a large keystone.
  const steps = detail ? 24 : 10;
  for (let k = 0; k < steps; k++) {
    const a = (k / steps) * Math.PI,
      b = ((k + 1) / steps) * Math.PI;
    bar(
      [-1.85 + 1.15 * Math.cos(a), 3, 2.25 + 1.15 * Math.sin(a)],
      [-1.85 + 1.15 * Math.cos(b), 3, 2.25 + 1.15 * Math.sin(b)],
      0.42,
      0.3,
    );
  }
  bar([-1.85, 3, 3.2], [-1.85, 3, 3.65], 0.5, 0.4);
  // Simple stone bench within the court.
  for (const u of [-2.8, -1.5]) bar([u, -2.7, 0], [u, -2.7, 0.4], 0.28);
  bar([-3, -2.7, 0.48], [-1.3, -2.7, 0.48], 0.7, 0.16);
};
