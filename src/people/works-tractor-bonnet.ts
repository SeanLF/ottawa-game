import { ExtrudeGeometry, Shape, Vector2 } from "three";
import { DARK, KIND, p3, shell } from "./shapes.ts";
import type { Builder } from "./works-tractor-block.ts";
import { GREEN, GREEN_DEEP, STEEL_GREY } from "./works-tractor-paint.ts";

type Station = [z: number, half: number, low: number, top: number, round: number];
const STATIONS: Station[] = [
  [0.1, 0.5, 0.94, 1.82, 0.13],
  [0.7, 0.49, 0.93, 1.79, 0.14],
  [1.35, 0.46, 0.92, 1.71, 0.15],
  [1.85, 0.42, 0.92, 1.61, 0.16],
  [2.05, 0.39, 0.93, 1.54, 0.16],
  [2.14, 0.35, 0.96, 1.48, 0.15],
];
const section = ([, half, low, top, round]: Station, steps: number) => {
  const corner = (cx: number, cy: number, r: number, from: number) =>
    Array.from({ length: steps + 1 }, (_, k) => {
      const a = from - (k * Math.PI) / (2 * steps);
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    });
  return [
    [-half, low],
    ...corner(-half + round, top - round, round, Math.PI),
    ...corner(half - round, top - round, round, Math.PI / 2),
    [half, low],
  ];
};
const nose = (b: Builder) => {
  const [z, ...rest] = STATIONS[STATIONS.length - 1],
    face = new Shape(section([z, ...rest], b.fine ? 5 : 2).map(([x, y]) => new Vector2(x, y)));
  b.add(new ExtrudeGeometry(face, { depth: 0.02, bevelEnabled: false }), DARK, { m: b.at(0, 0, 2.07) });
  for (const s of [-1, 1]) {
    b.add(new ExtrudeGeometry(lamp(s), { depth: 0.012, bevelEnabled: false }), "#efeee7", {
      kind: KIND.lamp,
      m: b.at(0, 0, 2.092),
    });
    if (b.fine) b.box(0.035, 0.46, 0.02, GREEN_DEEP, s * 0.325, 1.2, 2.095);
  }
  if (!b.fine) return;
  for (let k = 0; k < 6; k += 1) b.box(0.54, 0.018, 0.022, STEEL_GREY, 0, 1.015 + k * 0.047, 2.1);
  b.box(0.022, 0.29, 0.026, DARK, 0, 1.13, 2.108);
};
const lamp = (s: number) =>
  new Shape(
    [
      [0.05, 1.31],
      [0.27, 1.34],
      [0.3, 1.42],
      [0.08, 1.39],
    ].map(([x, y]) => new Vector2(s * x, y)),
  );
const halfAt = (z: number) => {
  const k = Math.max(
      1,
      STATIONS.findIndex((s) => s[0] >= z),
    ),
    [a, b] = [STATIONS[k - 1], STATIONS[k]];
  return a[1] + ((b[1] - a[1]) * (z - a[0])) / (b[0] - a[0]);
};
const vents = (b: Builder) => {
  for (const s of [-1, 1]) {
    for (let k = 0; k < 7; k += 1) {
      const z = 0.82 + k * 0.11,
        x = s * (halfAt(z) + 0.008);
      b.tube([p3(x, 1.14, z - 0.04), p3(x, 1.42 - k * 0.012, z + 0.04)], 0.019, DARK, { sides: 6 });
    }
    b.tube(
      [p3(s * 0.508, 1.05, 0.14), p3(s * 0.485, 1.07, 0.9), p3(s * 0.43, 1.06, 1.8), p3(s * 0.385, 1.05, 2.08)],
      0.012,
      GREEN_DEEP,
    );
  }
};
export const bonnet = (b: Builder) => {
  const stations = b.fine ? STATIONS : [STATIONS[0], STATIONS[2], STATIONS[4], STATIONS[5]];
  shell(
    b,
    stations.map((one) => section(one, b.fine ? 5 : 1).map(([x, y]) => p3(x, y, one[0]))),
    GREEN,
  );
  b.box(0.74, 0.04, 1.96, DARK, 0, 0.94, 1.09);
  nose(b);
  if (b.fine) vents(b);
};
