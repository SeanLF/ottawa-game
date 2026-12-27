// @ts-nocheck
/**
 * Memorial to the Victims of Communism, Canada, a Land of Refuge, 2024, by Paul Raff Studio: two bent walls of upright fins with rows of bronze rods, each rod pointing to a place of the sun, and a low slab of stone beside them.
 * Lines of the walls and of the slab from the map, 21 m long and up to 4 m high after canada.ca; the lean of the rods from photos on Wikimedia Commons (Ahunt, CC0). The slab carries no words here: the photos do not show them.
 */
import { frameOf, pen } from "./classic.ts";

const BRONZE = [0.082, 0.068, 0.057],
  FRAME = [0.05, 0.043, 0.037],
  ROWS = 14,
  STEP = 0.285;
/** Each wall from its low end to its high end: its line, the ground under it and its height along it. */
const ARCS = [
  {
    line: [
      [-968.9, -257.2],
      [-972.15, -256.8],
      [-975.8, -255.85],
      [-979.3, -253.65],
    ],
    z: 2.2,
    high: (t) => 2.45 + 1.55 * t ** 1.7,
    wave: 0,
  },
  {
    line: [
      [-968.75, -253.75],
      [-965.8, -253.6],
      [-963.15, -252.85],
      [-960.7, -251.8],
      [-958.35, -250.5],
    ],
    z: 2.6,
    high: (t) => 2.45 + 0.2 * t,
    wave: 1.7,
  },
];
export const WALLS = [
  ...ARCS.map(({ line }) => [
    ...line.map(([x, y]) => [x - 0.4, y - 0.9]),
    ...[...line].reverse().map(([x, y]) => [x + 0.4, y + 0.9]),
  ]),
  [
    [-963.6, -247.4],
    [-962.7, -247.4],
    [-962.7, -240.4],
    [-963.6, -240.4],
  ],
];
export const refuge = (s, x, y, detail) => {
  const d = pen(s, frameOf(0, [0, 0])),
    parts = detail ? 26 : 5;
  for (const { line, z, high, wave } of ARCS) {
    const run = [0];
    line.slice(1).forEach((p, k) => run.push(run[k] + Math.hypot(p[0] - line[k][0], p[1] - line[k][1])));
    const long = run.at(-1),
      spot = (u) => {
        const k = Math.min(
            line.length - 1,
            Math.max(
              1,
              run.findIndex((r) => r >= u),
            ),
          ),
          t = (u - run[k - 1]) / (run[k] - run[k - 1]),
          [a, b] = [line[k - 1], line[k]];
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      };
    const front = (u) => {
      const [a, b] = [spot(Math.max(0, u - 0.6)), spot(Math.min(long, u + 0.6))],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = [(b[1] - a[1]) / l, (a[0] - b[0]) / l];
      return n[1] > 0 ? n : [-n[0], -n[1]];
    };
    const at = (u, out, h) => {
        const p = spot(u),
          n = front(u);
        return [p[0] + n[0] * out, p[1] + n[1] * out, z + h];
      },
      level = (u) => Math.round(high(u / long) / STEP) * STEP,
      us = [...Array(parts + 1).keys()].map((k) => (k / parts) * long);
    for (let k = 0; k < parts; k += 1) {
      const [a, b] = [us[k], us[k + 1]],
        top = detail ? level((a + b) / 2) : high((a + b) / 2 / long);
      for (const e of [-1, 1])
        d.face(
          [at(a, 0.08 * e, -1), at(b, 0.08 * e, -1), at(b, 0.08 * e, top), at(a, 0.08 * e, top)],
          [...front((a + b) / 2).map((v) => v * e), 0],
          "slats",
          FRAME,
          [
            [a, -1, long, 99],
            [b, -1, long, 99],
            [b, top, long, 99],
            [a, top, long, 99],
          ],
        );
      d.face([at(a, -0.08, top), at(b, -0.08, top), at(b, 0.08, top), at(a, 0.08, top)], [0, 0, 1], "bronze", FRAME);
      /** The rods of one row lie side by side as a bent sheet through the wall: down on one side, up on the other. */
      for (let r = 1; r < ROWS; r += detail ? 1 : 3) {
        if (r * STEP > top - 0.05) continue;
        const lean = (u) => {
            const t = u / long;
            return (0.12 + 0.88 * t) * (-0.55 + (1.35 * r) / ROWS) + 0.16 * Math.sin(t * 5.2 + r * 0.75 + wave);
          },
          reach = (u) => 0.55 + 0.45 * Math.min(1, 0.35 + Math.abs(lean(u)) * 1.2),
          tip = (u, e) => at(u, e * reach(u) * Math.cos(lean(u)), r * STEP - e * reach(u) * Math.sin(lean(u)));
        for (const e of [-1, 1])
          d.face(
            [at(a, 0.08 * e, r * STEP), at(b, 0.08 * e, r * STEP), tip(b, e), tip(a, e)],
            [0, 0, 1],
            "slats",
            BRONZE,
            [
              [a, 0, long, r],
              [b, 0, long, r],
              [b, 0.8, long, r],
              [a, 0.8, long, r],
            ],
          );
      }
    }
    for (const u of [0, long])
      s.bar(at(u, 0, -1), at(u, 0, level(u) + 0.12), 0.2, "bronze", [...front(u), 0], 0.1, FRAME);
  }
  const slab = [
    [-963.4, -247.2],
    [-962.95, -247.2],
    [-962.95, -240.6],
    [-963.4, -240.6],
  ].map(([a, b]) => [a, b]);
  s.bar([-963.18, -247.2, 3.3], [-963.18, -240.6, 3.3], 0.42, "granite", [0, 0, 1], 1.9, [0.06, 0.062, 0.066]);
  if (detail)
    for (const e of [-1, 1])
      for (let k = 0; k < 4; k += 1) {
        const y0 = slab[0][1] + 0.2 + k * 1.58;
        d.face(
          [[y0], [y0 + 1.46]]
            .flatMap(([v], q) => [
              [-963.18 + 0.215 * e, v, q ? 2.85 : 4.05],
              [-963.18 + 0.215 * e, v, q ? 4.05 : 2.85],
            ])
            .sort((p, q) => Math.atan2(p[2] - 3.45, p[1] - y0 - 0.73) - Math.atan2(q[2] - 3.45, q[1] - y0 - 0.73)),
          [e, 0, 0],
          "granite",
          [0.2, 0.205, 0.21],
        );
      }
};
