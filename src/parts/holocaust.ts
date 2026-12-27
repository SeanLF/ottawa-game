// @ts-nocheck
/**
 * National Holocaust Monument, 2017, by Daniel Libeskind with Gail Lord, Claude Cormier, Edward Burtynsky and Doris Bergen: six triangles of concrete round a sunken place, laid out as a star.
 * Lines of the walls from the map, their heights, the leaning wall, the slopes and the floor from the laser scan of 2020 (holocaust.json), material from photos on Wikimedia Commons (HolocaustMonumentOverview.jpg, Ntl Holocaust Monument 1.jpg and 2.jpg). The photographs and words on the walls inside are left out.
 */
import { readFileSync } from "node:fs";
import { letters } from "./extras.ts";
import { frameOf, pen } from "./classic.ts";
import { cross, unit } from "./sheet.ts";
import { standing } from "./standing.ts";
import { word } from "./word.ts";

const { bank, floor } = JSON.parse(readFileSync(new URL("./holocaust.json", import.meta.url))),
  CONCRETE = [0.52, 0.51, 0.49],
  FLOOR = [0.43, 0.42, 0.395],
  GRAVEL = [0.25, 0.23, 0.2],
  SHRUBS = [
    [0.028, 0.06, 0.02],
    [0.04, 0.08, 0.026],
    [0.075, 0.1, 0.03],
  ],
  LOOK = "concrete";
const VOID = [
    [-1393.6, -399.7, 5.6],
    [-1388.2, -386.6, 7.2],
    [-1376.4, -391.5, 5.9],
  ],
  PILLAR = [-1364.3, -382.3, 3.0, 1.6];
/** Each wall: its two ends and its height at both. */
const LINES = [
  [[-1424.6, -396.3], [-1404.5, -399.9], -4.6, -3.7],
  [[-1404.5, -399.9], [-1413.6, -404.2], -3.6, -3.4],
  [[-1413.6, -404.2], [-1396.4, -409.6], -3.5, -2.5],
  [[-1396.8, -396.5], [-1399.9, -406.3], 0.2, 0.0],
  [[-1396.4, -409.6], [-1402.8, -427.9], -2.3, -1.4],
  [[-1403.4, -428.3], [-1382.4, -414.4], -1.4, -1.5],
  [[-1382.4, -414.4], [-1377.4, -416.7], -1.5, -1.5],
  [[-1377.4, -416.7], [-1368.8, -403.3], -0.9, -1.0],
  [[-1368.8, -403.3], [-1358.8, -397.0], -1.4, -1.3],
  [[-1358.8, -397.0], [-1364.1, -395.8], -1.3, -1.0],
  [[-1364.1, -395.8], [-1353.1, -378.6], -0.7, -1.2],
  [[-1381.2, -387.5], [-1349.3, -372.0], -2.5, -1.3],
  [[-1349.3, -372.0], [-1347.3, -368.3], -1.3, -1.3],
];
const strip = ([a, b], [c, d], half) => {
  const l = Math.hypot(c - a, d - b),
    n = [((d - b) / l) * half, ((a - c) / l) * half];
  return [
    [a + n[0], b + n[1]],
    [c + n[0], d + n[1]],
    [c - n[0], d - n[1]],
    [a - n[0], b - n[1]],
  ];
};
export const WALLS = [
  ...LINES.map(([a, b]) => strip(a, b, 0.5)),
  VOID.map(([a, b]) => [a, b]),
  [
    [-1371.0, -394.4],
    [-1365.6, -398.0],
    [-1352.8, -378.2],
    [-1358.2, -374.6],
  ],
  [
    [-1365.8, -383.8],
    [-1362.8, -383.8],
    [-1362.8, -380.8],
    [-1365.8, -380.8],
  ],
];
export const holocaust = (s, x, y, detail) => {
  const d = pen(s, frameOf(0, [0, 0])),
    mesh = ({ v, t }, look, tone) => {
      for (let k = 0; k < t.length; k += 3) {
        const p = [0, 1, 2].map((q) => [0, 1, 2].map((e) => v[t[k + q] * 3 + e])),
          n = unit(
            cross(
              p[1].map((c, e) => c - p[0][e]),
              p[2].map((c, e) => c - p[0][e]),
            ),
          );
        s.put(
          "solid",
          p,
          n,
          p.map(([a, b]) => [a, b, 1e6, 0]),
          look,
          tone,
        );
      }
    };
  mesh(floor, "terrace", FLOOR);
  mesh(bank, "flat", GRAVEL);
  const wall = (a, b, half, z0, z1) =>
    standing(
      d,
      a,
      b,
      half,
      [
        [0, z0],
        [Math.hypot(b[0] - a[0], b[1] - a[1]), z1],
      ],
      { foot: -7.6, look: LOOK, tone: CONCRETE },
    );
  const walls = LINES.map(([a, b, z0, z1]) => wall(a, b, 0.22, z0, z1));
  VOID.forEach((a, k) => {
    const b = VOID[(k + 1) % 3];
    wall(a, b, 0.3, a[2], b[2]);
  });
  wall([PILLAR[0] - 1.5, PILLAR[1]], [PILLAR[0] + 1.5, PILLAR[1]], 1.5, PILLAR[3], PILLAR[3]);
  const apex = [-1365.3, -397.6, 6.0],
    end = [-1352.6, -377.9, 2.9],
    west = [-5.5, 3.5],
    foot = (p) => [p[0] + (west[0] * (p[2] + 7)) / 13, p[1] + (west[1] * (p[2] + 7)) / 13, -7.6],
    thick = [0.42, -0.27, 0.28],
    back = (p) => p.map((v, k) => v + thick[k]),
    F = [foot(apex), foot(end), end, apex],
    B = F.map(back),
    n = unit(
      cross(
        F[1].map((v, k) => v - F[0][k]),
        F[3].map((v, k) => v - F[0][k]),
      ),
    ),
    run = Math.hypot(end[0] - apex[0], end[1] - apex[1]),
    flat = [
      [0, 0, run, 14],
      [run, 0, run, 14],
      [run, 11, run, 14],
      [0, 14, run, 14],
    ],
    out = n[0] < 0 ? n : n.map((v) => -v);
  d.face(F, out, LOOK, CONCRETE, flat);
  d.face(
    B,
    out.map((v) => -v),
    LOOK,
    CONCRETE,
    flat,
  );
  const middle = [0, 1, 2].map((k) => [...F, ...B].reduce((sum, p) => sum + p[k], 0) / 8);
  for (const [a, b] of [
    [1, 2],
    [2, 3],
    [3, 0],
  ]) {
    const p = [F[a], F[b], B[b], B[a]],
      m = unit(
        cross(
          p[1].map((v, k) => v - p[0][k]),
          p[3].map((v, k) => v - p[0][k]),
        ),
      ),
      away =
        p[0].reduce((sum, v, k) => sum + ((v + p[1][k] + p[2][k] + p[3][k]) / 4 - middle[k]) * m[k], 0) > 0
          ? m
          : m.map((v) => -v);
    d.face(p, away, LOOK, CONCRETE);
  }
  if (!detail) return;
  let q = 71;
  const r = () => {
    q = (q * 16807) % 2147483647;
    return q / 2147483647;
  };
  for (let k = 0; k < bank.t.length && k < 1e5; k += 3) {
    if (r() > 0.42) continue;
    const p = [0, 1, 2].map((e) => [0, 1, 2].map((c) => bank.v[bank.t[k + e] * 3 + c])),
      area = Math.abs((p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1])) / 2;
    if (area < 0.9) continue;
    const m = [0, 1, 2].map((c) => (p[0][c] + p[1][c] + p[2][c]) / 3),
      tall = r() > 0.8,
      size = 0.35 + r() * 0.35,
      z = m[2];
    d.turned(
      m.slice(0, 2),
      tall
        ? [
            [size * 0.8, z - 0.2],
            [size * 0.9, z + 0.4],
            [0.02, z + 1.9],
          ]
        : [
            [size, z - 0.2],
            [size * 1.1, z + size * 0.4],
            [size * 0.6, z + size * 0.85],
            [0.02, z + size],
          ],
      6,
      "grass",
      SHRUBS[Math.floor(r() * 3)],
    );
  }
  const sign = walls[3],
    face = (Math.atan2(-sign.n[1], -sign.n[0]) * 180) / Math.PI,
    flip = Math.cos((face * Math.PI) / 180) > 0 ? -1 : 1,
    look = flip > 0 ? face : face + 180;
  for (const [text, z] of [
    ["NATIONAL HOLOCAUST MONUMENT", -2.45],
    ["MONUMENT NATIONAL DE L'HOLOCAUSTE", -2.85],
  ])
    letters(
      s,
      {
        at: sign.at(5.6, flip * -1.03, 0).slice(0, 2),
        face: look,
        from: z,
        out: 0.01,
        look: "boards",
        tone: [0.12, 0.12, 0.115],
      },
      word(text, 0.2),
      false,
    );
};
