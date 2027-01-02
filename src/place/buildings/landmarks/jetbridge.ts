import { word } from "./extruded-text.ts";
import { cross, dot, type sheet, unit } from "./mesh-sheet.ts";
import { letters } from "./roof-details.ts";

type Sheet = ReturnType<typeof sheet>;
type Point = number[];
const SKIN = [0.47, 0.44, 0.385],
  TRIM = [0.6, 0.61, 0.6],
  METAL = [0.43, 0.45, 0.46],
  BLACK = [0.025, 0.027, 0.03],
  LAMP = [0.95, 0.9, 0.7],
  YELLOW = [0.72, 0.5, 0.06],
  SECTIONS = [
    { from: 0, to: 0.42, wide: 3.1, high: 2.8 },
    { from: 0.38, to: 0.73, wide: 2.84, high: 2.56 },
    { from: 0.69, to: 1, wide: 2.6, high: 2.34 },
  ],
  SHORT = 18,
  RIB = 0.95,
  SEAM = 2.3,
  CAB = { wide: 3.3, high: 2.9, back: 0.4, out: 2.4 };
interface Drum {
  a: Point;
  b: Point;
  r: number;
  sides: number;
  tone: number[];
  look?: string;
}
const face = (s: Sheet, points: Point[], out: Point, look: string, tone: number[]): void => {
  const [a, b, c] = points,
    n = unit(
      cross(
        b.map((v, k) => v - a[k]),
        c.map((v, k) => v - b[k]),
      ),
    ),
    fits = dot(n, out) >= 0,
    long = Math.hypot(...b.map((v, k) => v - a[k]));
  s.put(
    "solid",
    fits ? points : [...points].reverse(),
    fits ? n : n.map((v) => -v),
    points.map((p) => [Math.hypot(p[0] - a[0], p[1] - a[1]), p[2] - a[2], long, 3]),
    look,
    tone,
  );
};
const drum = (s: Sheet, { a, b, r, sides, tone, look = "steel" }: Drum): void => {
  const way = unit(b.map((v, k) => v - a[k])),
    side = unit(cross(way, Math.abs(way[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])),
    over = cross(side, way),
    rim = Array.from({ length: sides }, (_, k) => {
      const t = (k / sides) * Math.PI * 2;
      return side.map((v, q) => (v * Math.cos(t) + over[q] * Math.sin(t)) * r);
    }),
    at = (p: Point, q: Point): Point => p.map((v, k) => v + q[k]);
  rim.forEach((p, k) => {
    const q = rim[(k + 1) % sides];
    face(s, [at(a, p), at(a, q), at(b, q), at(b, p)], at(p, q), look, tone);
  });
  face(
    s,
    rim.map((p) => at(a, p)),
    way.map((v) => -v),
    look,
    tone,
  );
  face(
    s,
    rim.map((p) => at(b, p)),
    way,
    look,
    tone,
  );
};
const frameOf = ([x0, y0, x1, y1, top]: readonly number[]) => {
  const long = Math.hypot(x1 - x0, y1 - y0),
    d = [(x1 - x0) / long, (y1 - y0) / long, 0],
    mid = (t: number): number => top - 1.4 - (0.9 * t) / long,
    at = (t: number, aside: number, z: number): Point => [
      x0 + d[0] * t - d[1] * aside,
      y0 + d[1] * t + d[0] * aside,
      z,
    ];
  return { long, d, mid, at, across: [-d[1], d[0], 0], top };
};
type Frame = ReturnType<typeof frameOf>;
interface Section {
  from: number;
  to: number;
  wide: number;
  high: number;
}
const lineOf =
  (f: Frame) =>
  (t: number, aside: number, up: number): Point =>
    f.at(t, aside, f.mid(t) + up);
const sided = (s: Sheet, f: Frame, { from, to, wide, high }: Section): void => {
  const [a, b] = [from * f.long, to * f.long],
    line = lineOf(f);
  for (const e of [-1, 1]) {
    const side = (e * wide) / 2;
    s.bar(line(a, side, 0.35), line(b, side, 0.35), 0.05, "curtain:7", [0, 0, 1], 0.55);
    for (const up of [-high / 2, high / 2])
      s.bar(line(a, side, up), line(b, side, up), 0.14, "steel", [0, 0, 1], 0.14, TRIM);
    for (let t = a + 0.5; t < b - 0.3; t += RIB) {
      const out = e * (wide / 2 + 0.03);
      s.bar(line(t, out, -high / 2 + 0.1), line(t, out, -0.02), 0.09, "metal", f.d, 0.07, METAL);
    }
  }
};
const seamed = (s: Sheet, f: Frame, { from, to, wide, high }: Section): void => {
  const [a, b] = [from * f.long, to * f.long],
    line = lineOf(f);
  for (let t = a + 1; t < b; t += SEAM)
    s.bar(line(t, -wide / 2, high / 2 + 0.03), line(t, wide / 2, high / 2 + 0.03), 0.1, "metal", f.d, 0.07, METAL);
  for (const t of [a + 0.1, b - 0.1])
    for (const e of [-1, 1]) {
      const [side, up] = [(e * wide) / 2, (e * high) / 2];
      s.bar(line(t, side, -high / 2), line(t, side, high / 2), 0.22, "steel", f.d, 0.14, TRIM);
      s.bar(line(t, -wide / 2, up), line(t, wide / 2, up), 0.22, "steel", f.d, 0.14, TRIM);
    }
};
const tunnel = (s: Sheet, f: Frame, fine: boolean): void => {
  const [first, middle, last] = SECTIONS,
    sections =
      f.long < SHORT
        ? [
            { ...first, to: 0.6 },
            { ...last, from: 0.55 },
          ]
        : [first, middle, last],
    line = lineOf(f);
  for (const part of sections) {
    const [a, b] = [part.from * f.long, part.to * f.long];
    s.bar(line(a, 0, 0), line(b, 0, 0), part.wide, "plaster", [0, 0, 1], part.high, SKIN);
    if (!fine) continue;
    sided(s, f, part);
    seamed(s, f, part);
  }
};
const rotunda = (s: Sheet, f: Frame, fine: boolean): void => {
  const z = f.mid(0),
    sides = fine ? 16 : 6,
    up = (h: number): Point => f.at(0, 0, h);
  drum(s, { a: up(-0.5), b: up(z - 1.6), r: 0.5, sides: fine ? 10 : 4, tone: METAL });
  drum(s, { a: up(z - 1.6), b: up(z + 1.6), r: 2.2, sides: sides, tone: SKIN, look: "plaster" });
  if (!fine) return;
  drum(s, { a: up(z + 0.05), b: up(z + 0.65), r: 2.23, sides: sides, tone: BLACK });
  for (const h of [-1.6, 1.6]) drum(s, { a: up(z + h - 0.08), b: up(z + h + 0.08), r: 2.34, sides: sides, tone: TRIM });
  drum(s, { a: up(-0.05), b: up(0.3), r: 1, sides: 10, tone: TRIM });
};
const drive = (s: Sheet, f: Frame, fine: boolean): void => {
  const t = f.long * (f.long < SHORT ? 0.78 : 0.84),
    z = f.mid(t),
    wide = 1.75;
  for (const e of [-1, 1]) {
    s.bar(f.at(t, e * wide, 0.7), f.at(t, e * wide, z + 1.55), 0.34, "steel", f.d, 0.34, METAL);
    drum(s, {
      a: f.at(t - 0.24, e * 1.45, 0.62),
      b: f.at(t + 0.24, e * 1.45, 0.62),
      r: 0.62,
      sides: fine ? 16 : 6,
      tone: BLACK,
    });
    if (!fine) continue;
    drum(s, { a: f.at(t - 0.27, e * 1.45, 0.62), b: f.at(t + 0.27, e * 1.45, 0.62), r: 0.26, sides: 8, tone: TRIM });
    s.bar(f.at(t, e * wide, 1.2), f.at(t, e * wide, z - 0.4), 0.18, "steel", f.d, 0.18, TRIM);
  }
  s.bar(f.at(t, -wide, 0.85), f.at(t, wide, 0.85), 0.42, "steel", [0, 0, 1], 0.36, YELLOW);
  if (!fine) return;
  for (const h of [z - 1.45, z + 1.55])
    s.bar(f.at(t, -wide, h), f.at(t, wide, h), 0.3, "steel", [0, 0, 1], 0.24, METAL);
  drum(s, { a: f.at(t, wide, z + 1.55), b: f.at(t, wide, z + 1.85), r: 0.12, sides: 8, tone: YELLOW });
};
const cab = (s: Sheet, f: Frame, heading: number, fine: boolean): void => {
  const z = f.mid(f.long),
    t = (heading * Math.PI) / 180,
    d = [Math.cos(t), Math.sin(t), 0],
    across = [-d[1], d[0], 0],
    o = f.at(f.long, 0, z),
    at = (a: number, b: number, up: number): Point => [
      o[0] + d[0] * a + across[0] * b,
      o[1] + d[1] * a + across[1] * b,
      z + up,
    ],
    half = CAB.wide / 2,
    top = CAB.high / 2;
  drum(s, { a: at(0, 0, -top), b: at(0, 0, top - 0.1), r: 1.7, sides: fine ? 14 : 6, tone: SKIN, look: "plaster" });
  s.bar(at(-CAB.back, 0, 0), at(CAB.out, 0, 0), CAB.wide, "plaster", [0, 0, 1], CAB.high, TRIM);
  for (const k of fine ? [0, 1, 2, 3] : [0]) {
    const a = CAB.out + 0.12 + k * 0.24,
      w = half - 0.15 - (k % 2) * 0.14,
      h = top - 0.2 - (k % 2) * 0.14;
    for (const e of [-1, 1]) {
      s.bar(at(a, e * w, -h), at(a, e * w, h), 0.26, "plaster", d, 0.2, BLACK);
      if (fine) s.bar(at(a, -w, e * h), at(a, w, e * h), 0.26, "plaster", d, 0.2, BLACK);
    }
  }
  if (!fine) return;
  for (const e of [-1, 1]) {
    s.bar(
      at(0.2, e * (half + 0.02), 0.35),
      at(CAB.out - 0.2, e * (half + 0.02), 0.35),
      0.05,
      "curtain:7",
      [0, 0, 1],
      0.8,
    );
    s.bar(
      at(CAB.out - 0.3, e * 1.2, top + 0.08),
      at(CAB.out + 0.1, e * 1.2, top + 0.08),
      0.22,
      "steel",
      [0, 0, 1],
      0.14,
      LAMP,
    );
  }
  s.bar(
    at(-CAB.back, 0, top + 0.06),
    at(CAB.out + 0.1, 0, top + 0.06),
    CAB.wide + 0.14,
    "metal",
    [0, 0, 1],
    0.12,
    METAL,
  );
  s.bar(
    at(CAB.out - 0.1, -half, -top - 0.08),
    at(CAB.out - 0.1, half, -top - 0.08),
    0.3,
    "steel",
    [0, 0, 1],
    0.2,
    YELLOW,
  );
};
const stair = (s: Sheet, f: Frame): void => {
  const from = f.long * (f.long < SHORT ? 0.72 : 0.8),
    floor = f.mid(from) - 1.2,
    steps = Math.ceil(floor / 0.27),
    aside = -2.35,
    spot = (k: number): Point => f.at(from - k * 0.29, aside, floor - (floor * k) / steps);
  s.bar(f.at(from, -1.3, floor), f.at(from, -2.9, floor), 1.1, "metal", [0, 0, 1], 0.1, METAL);
  for (let k = 1; k <= steps; k += 1)
    s.bar(
      f.at(from - 0.4 - k * 0.29, aside + 0.45, floor - (floor * k) / steps + 0.03),
      f.at(from - 0.4 - k * 0.29, aside - 0.45, floor - (floor * k) / steps + 0.03),
      0.27,
      "metal",
      [0, 0, 1],
      0.06,
      METAL,
    );
  for (const e of [-0.5, 0.5]) {
    const rail = (k: number, up: number): Point => {
      const p = spot(k);
      return [p[0] - f.d[0] * 0.4 + f.across[0] * e, p[1] - f.d[1] * 0.4 + f.across[1] * e, p[2] + up];
    };
    s.bar(rail(0, 0), rail(steps, 0.06), 0.06, "steel", [0, 0, 1], 0.22, TRIM);
    s.bar(rail(0, 1), rail(steps, 1.05), 0.06, "steel", [0, 0, 1], 0.06, YELLOW);
    for (let k = 0; k <= steps; k += 4) s.bar(rail(k, 0), rail(k, 1.05), 0.05, "steel", f.d, 0.05, YELLOW);
  }
};
const board = (s: Sheet, f: Frame, gate: number): void => {
  const t = f.long * 0.9,
    z = f.mid(t) + 1.75,
    [x, y] = f.at(t, -1.32, z);
  s.bar(f.at(t - 0.6, -1.32, z), f.at(t + 0.6, -1.32, z), 0.1, "plaster", [0, 0, 1], 0.75, BLACK);
  letters(
    s,
    {
      at: [x, y],
      face: (Math.atan2(-f.across[1], -f.across[0]) * 180) / Math.PI,
      from: z - 0.25,
      tone: LAMP,
      look: "plaster",
      out: 0.07,
    },
    word(String(gate), 0.5),
    false,
  );
};
export const jetbridge = (s: Sheet, row: readonly number[], gate: number, fine: boolean): void => {
  const f = frameOf(row),
    heading = row[5] ?? (Math.atan2(f.d[1], f.d[0]) * 180) / Math.PI;
  tunnel(s, f, fine);
  rotunda(s, f, fine);
  drive(s, f, fine);
  cab(s, f, heading, fine);
  if (!fine) return;
  stair(s, f);
  board(s, f, gate);
};
