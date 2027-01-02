import { columns, rowOfLook } from "../../rendering/facade-table.ts";
import type { Wall } from "./footprint-shapes.ts";
import type { Coat, GableSpec } from "./gable.ts";
import { ends, gable } from "./gable.ts";
import type { sheet } from "./mesh-sheet.ts";
import styles from "./styles.json" with { type: "json" };

type Point = number[];
type Look = string | number;
type Roof = readonly (string | number[])[];
type Sheet = ReturnType<typeof sheet>;
type LatheDraw = {
  put: (
    kind: "solid",
    points: Point[],
    n: Point,
    walls: Point[],
    look: string,
    tone: number[],
    round?: Point[],
  ) => void;
};
type Pair = [Point, Point];
interface Style {
  look: string;
  made: number;
  round: boolean;
  every: number;
  wide: number;
  high: number;
  paint: string[];
  trim: string;
  roof: string;
  tiles: string[];
  buttress?: boolean;
  dormers?: number;
  chimneys?: number;
  pilasters?: boolean;
  crenel?: boolean;
}
interface Kit {
  look: string;
  plain: string;
  belfry: string;
  trim: number[];
  tone?: number[];
  roof: Roof;
  dome: number[];
  church: boolean;
  round?: boolean;
}
interface TopSpec {
  s: Sheet;
  at: Point;
  h: number;
  z: number;
  rise: number;
  sides: number;
  turn: number;
  roof: Roof;
  trim: number[];
  plain: string;
  detail: boolean;
  belfry: string;
  dome: number[];
  tone?: number[];
  mast: number;
}
interface TowerSpec {
  at: Point;
  size: number;
  turn: number;
  sides: number;
  eaves: number;
  rise: number;
  top: string;
  roof?: string;
  mast?: number;
  floors?: number;
}
interface PorticoSpec {
  at: Point;
  face: number;
  wide: number;
  columns: number;
  high: number;
  pediment: boolean;
  square: boolean;
  ground: number;
}
const unit = (v: Point): Point => {
  const l = Math.hypot(...v) || 1;
  return v.map((q) => q / l);
};
const none = [0, 0, 1e6, 0];
const ringOf = ([x, y]: number[], half: number, sides: number, turn: number): Point[] => {
  const r = half / Math.cos(Math.PI / sides),
    t = (turn * Math.PI) / 180;
  return Array.from({ length: sides }, (_, k) => {
    const a = t + ((k - 0.5) / sides) * Math.PI * 2;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });
};
const pairs = (ring: Point[]): Pair[] => ring.map((a, k) => [a, ring[(k + 1) % ring.length]]);
export const lathe = (
  s: LatheDraw,
  at: number[],
  steps: number[][],
  sides: number,
  turn: number,
  look: string,
  tone: number[] | undefined,
  smooth = sides > 8,
) => {
  for (let k = 1; k < steps.length; k += 1) {
    const [[r0, z0], [r1, z1]] = [steps[k - 1], steps[k]],
      low = ringOf(at, Math.max(r0, 1e-3), sides, turn),
      top = ringOf(at, Math.max(r1, 1e-3), sides, turn),
      lean = unit([z1 - z0, r0 - r1]),
      n = ([x, y]: number[]): Point => {
        const o = unit([x - at[0], y - at[1]]);
        return [o[0] * lean[0], o[1] * lean[0], lean[1]];
      };
    for (let q = 0; q < sides; q += 1) {
      const e = (q + 1) % sides,
        wide = Math.hypot(low[e][0] - low[q][0], low[e][1] - low[q][1]),
        tall = Math.hypot(z1 - z0, r0 - r1),
        mid = n([(low[q][0] + low[e][0]) / 2, (low[q][1] + low[e][1]) / 2]),
        points = [
          [...low[q], z0],
          [...low[e], z0],
          ...(r1 > 0.01
            ? [
                [...top[e], z1],
                [...top[q], z1],
              ]
            : [[...at, z1]]),
        ],
        flat = [
          [0, 0, wide, -tall],
          [wide, 0, wide, -tall],
          ...(r1 > 0.01
            ? [
                [wide, tall, wide, -tall],
                [0, tall, wide, -tall],
              ]
            : [[wide / 2, tall, wide, -tall]]),
        ];
      if (smooth) {
        const [a, b] = [n(low[q]), n(low[e])];
        s.put("solid", points, mid, flat, look, tone as number[], points.length > 3 ? [a, b, b, a] : [a, b, mid]);
      } else s.put("solid", points, mid, flat, look, tone as number[]);
    }
  }
};
const lid = (s: Sheet, ring: Point[], z: number, look: Look, tone?: number[]) =>
  s.put(
    "solid",
    ring.map(([x, y]) => [x, y, z]),
    [0, 0, 1],
    ring.map(([x, y]) => [x, y, 0, 0]),
    look,
    tone,
  );
const stage = (
  s: Sheet,
  ring: Point[],
  z0: number,
  z1: number,
  look: Look,
  tone: number[] | undefined,
  foot = z0,
  floors = 0,
) => {
  for (const [a, b] of pairs(ring)) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = [(b[1] - a[1]) / l, (a[0] - b[0]) / l, 0],
      h = z1 - foot;
    s.put(
      "solid",
      [
        [...a, z0],
        [...b, z0],
        [...b, z1],
        [...a, z1],
      ],
      n,
      [
        [0, z0 - foot, l, h + 1000 * floors],
        [l, z0 - foot, l, h + 1000 * floors],
        [l, h, l, h + 1000 * floors],
        [0, h, l, h + 1000 * floors],
      ],
      look,
      tone,
    );
  }
};
const band = (
  s: Sheet,
  at: Point,
  half: number,
  sides: number,
  turn: number,
  z0: number,
  z1: number,
  out: number,
  look: Look,
  tone: number[] | undefined,
) => {
  const inner = ringOf(at, half, sides, turn),
    outer = ringOf(at, half + out, sides, turn);
  stage(s, outer, z0, z1, look, tone);
  pairs(inner).forEach(([a, b], k) => {
    const [c, d] = pairs(outer)[k];
    for (const [z, n] of [
      [z1, 1],
      [z0, -1],
    ]) {
      const p = [
        [...c, z],
        [...d, z],
        [...b, z],
        [...a, z],
      ];
      s.put("solid", n > 0 ? p : p.reverse(), [0, 0, n], [none, none, none, none], look, tone);
    }
  });
};
const cross = (s: Sheet, [x, y]: number[], z: number, size: number, turn: number) => {
  const t = (turn * Math.PI) / 180,
    d = [-Math.sin(t) * size * 0.28, Math.cos(t) * size * 0.28];
  s.bar([x, y, z], [x, y, z + size], 0.16, "bronze", [1, 0, 0], 0.16, [0.24, 0.18, 0.07]);
  s.bar(
    [x - d[0], y - d[1], z + size * 0.66],
    [x + d[0], y + d[1], z + size * 0.66],
    0.16,
    "bronze",
    [0, 0, 1],
    0.16,
    [0.24, 0.18, 0.07],
  );
};
const roofLook = (roof: Roof): string => roof[0] as string;
const roofTone = (roof: Roof): number[] => roof[1] as number[];
const TOPS: Record<string, (spec: TopSpec) => void> = {
  pyramid: ({ s, at, h, z, rise, sides, turn, roof, detail }) => {
    lathe(
      s,
      at,
      [
        [h * 1.1, z],
        [h * 0.78, z + rise * 0.24],
        [0, z + rise],
      ],
      sides,
      turn,
      roofLook(roof),
      roofTone(roof),
    );
    if (detail) s.bar([...at, z + rise - 0.4], [...at, z + rise + 1.8], 0.12, "bronze");
  },
  hip: ({ s, at, h, z, rise, sides, turn, roof }) =>
    lathe(
      s,
      at,
      [
        [h * 1.08, z],
        [0, z + rise],
      ],
      sides,
      turn,
      roofLook(roof),
      roofTone(roof),
    ),
  cone: ({ s, at, h, z, rise, turn, roof, detail }) => {
    lathe(
      s,
      at,
      [
        [h * 1.12, z],
        [h * 0.84, z + rise * 0.2],
        [0, z + rise],
      ],
      detail ? 16 : 8,
      turn,
      roofLook(roof),
      roofTone(roof),
      true,
    );
    if (detail) s.bar([...at, z + rise - 0.4], [...at, z + rise + 2], 0.12, "bronze");
  },
  chateau: ({ s, at, h, z, rise, sides, turn, roof }) => {
    lathe(
      s,
      at,
      [
        [h * 1.08, z],
        [h * 0.9, z + rise * 0.14],
        [h * 0.32, z + rise],
      ],
      sides,
      turn,
      roofLook(roof),
      roofTone(roof),
    );
    lid(s, ringOf(at, h * 0.32, sides, turn), z + rise, roofLook(roof), roofTone(roof));
  },
  mansard: ({ s, at, h, z, rise, sides, turn, roof, mast }) => {
    lathe(
      s,
      at,
      [
        [h * 1.06, z],
        [h * 0.86, z + rise * 0.22],
        [h * 0.74, z + rise * 0.55],
        [h * 0.7, z + rise],
      ],
      sides,
      turn,
      roofLook(roof),
      roofTone(roof),
    );
    lid(s, ringOf(at, h * 0.7, sides, turn), z + rise, roofLook(roof), roofTone(roof));
    if (mast)
      s.bar([...at, z + rise - 0.2], [...at, z + rise + mast], 0.16, "plaster", [1, 0, 0], 0.16, [0.6, 0.6, 0.58]);
  },
  spire: ({ s, at, h, z, rise, turn, roof, trim, plain, detail }) => {
    if (detail)
      for (const [x, y] of ringOf(at, h * 0.86, 4, turn))
        lathe(
          s,
          [x, y],
          [
            [0.55, z - 1],
            [0.55, z + 1.6],
            [0, z + 5],
          ],
          4,
          turn,
          plain,
          trim,
        );
    lathe(
      s,
      at,
      [
        [h * 1.02, z],
        [h * 0.68, z + rise * 0.1],
        [0, z + rise],
      ],
      8,
      turn,
      roofLook(roof),
      roofTone(roof),
      false,
    );
    cross(s, at, z + rise - 0.5, 2.6, turn);
  },
  "tin-spire": ({ s, at, h, z, rise, turn, roof, detail, belfry }) => {
    lathe(
      s,
      at,
      [
        [h * 1.02, z],
        [h * 0.72, z + 1.6],
      ],
      8,
      turn,
      roofLook(roof),
      roofTone(roof),
      false,
    );
    for (const [from, to, wide] of [
      [1.4, 7, h * 0.7],
      [7, 11, h * 0.52],
    ]) {
      stage(s, ringOf(at, wide, 8, turn), z + from, z + to, belfry, roofTone(roof));
      if (detail) band(s, at, wide, 8, turn, z + to - 0.4, z + to, 0.4, roofLook(roof), roofTone(roof));
    }
    lathe(
      s,
      at,
      [
        [h * 0.6, z + 11],
        [h * 0.36, z + 12.6],
        [0, z + rise],
      ],
      8,
      turn,
      roofLook(roof),
      roofTone(roof),
      false,
    );
    cross(s, at, z + rise - 0.4, 2.8, turn);
  },
  crenel: ({ s, at, h, z, sides, turn, plain, trim, detail }) => {
    lid(s, ringOf(at, h - 0.05, sides, turn), z - 0.7, "flat");
    if (!detail) return;
    for (const [a, b] of pairs(ringOf(at, h - 0.2, sides, turn))) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = Math.max(2, Math.round(l / 1.7));
      for (let k = 0; k < n; k += 1) {
        const t = (k + 0.5) / n,
          p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        s.bar(
          [...p, z - 0.1],
          [...p, z + 0.8],
          (l / n) * 0.55,
          plain,
          [(b[1] - a[1]) / l, (a[0] - b[0]) / l, 0],
          0.4,
          trim,
        );
      }
    }
  },
  piers: ({ s, at, h, z, rise, turn, roof, plain, trim, tone, detail }) => {
    lid(s, ringOf(at, h, 4, turn), z, "flat");
    const rim = ringOf(at, h, 4, turn),
      w = h * 0.23;
    for (const [x, y] of ringOf(at, h - w * 0.8, 4, turn)) {
      lathe(
        s,
        [x, y],
        [
          [w, z - 6],
          [w, z + rise * 0.28],
        ],
        4,
        turn,
        plain,
        tone,
      );
      lathe(
        s,
        [x, y],
        [
          [w * 1.12, z + rise * 0.28],
          [0, z + rise],
        ],
        4,
        turn,
        roofLook(roof),
        roofTone(roof),
      );
    }
    for (const [a, b] of pairs(rim)) {
      s.bar([...a, z + 0.25], [...b, z + 0.25], 0.3, roofLook(roof), [0, 0, 1], 0.4, roofTone(roof));
      s.bar([...a, z + 1.5], [...b, z + 1.5], 0.3, roofLook(roof), [0, 0, 1], 0.25, roofTone(roof));
      if (detail)
        for (let k = 1; k < 9; k += 1) {
          const p = a.map((v, q) => v + ((b[q] - v) * k) / 9);
          s.bar([...p, z + 0.3], [...p, z + 1.5], 0.24, roofLook(roof), [1, 0, 0], 0.24, roofTone(roof));
        }
    }
  },
  flat: ({ s, at, h, z, sides, turn }) => lid(s, ringOf(at, h, sides, turn), z, "flat"),
  "lantern-glass": ({ s, at, h, z, sides, turn }) => lid(s, ringOf(at, h, sides, turn), z, "curtain:3"),
  dome: ({ s, at, h, z, rise, sides, turn, trim, plain, detail, dome }) => {
    band(s, at, h, sides, turn, z - 0.5, z, 0.35, plain, trim);
    lathe(
      s,
      at,
      Array.from({ length: detail ? 9 : 5 }, (_, k, n = detail ? 8 : 4) => [
        h * Math.cos((k / n) * Math.PI * 0.5),
        z + rise * Math.sin((k / n) * Math.PI * 0.5),
      ]),
      detail ? 24 : 12,
      turn,
      "copper",
      dome,
    );
    lathe(
      s,
      at,
      [
        [0.5, z + rise - 0.2],
        [0.3, z + rise + 0.9],
        [0, z + rise + 2],
      ],
      8,
      turn,
      "bronze",
      undefined,
    );
  },
  onion: ({ s, at, h, z, rise, sides, turn, trim, plain, detail, dome }) => {
    band(s, at, h, sides, turn, z - 0.5, z, 0.3, plain, trim);
    lathe(
      s,
      at,
      [
        [0.8, 0],
        [1.02, 0.14],
        [1.06, 0.26],
        [0.86, 0.46],
        [0.46, 0.66],
        [0.16, 0.82],
        [0, 1],
      ].map(([a, b]) => [h * a, z + rise * b]),
      detail ? 20 : 10,
      turn,
      "copper",
      dome,
    );
    cross(s, at, z + rise - 0.3, 2.4, turn);
  },
};
export const tower = (
  s: Sheet,
  { at, size, turn, sides, eaves: z, rise, top, mast = 0, floors = 0 }: TowerSpec,
  { look, plain, belfry, trim, tone, roof, dome, church }: Kit,
  detail: boolean,
) => {
  const h = size / 2,
    ring = ringOf(at, h, sides, turn),
    bell = Math.min(z * 0.3, 7.5),
    foot = church ? z * 0.42 : 0;
  if (church) stage(s, ring, -4, foot, plain, tone, 0);
  if (floors) stage(s, ring, -4, z, look, tone, 0, floors);
  else {
    stage(s, ring, church ? foot : -4, z - bell, look, tone, foot);
    stage(s, ring, z - bell, z, belfry, tone);
  }
  if (detail && !floors) {
    band(s, at, h, sides, turn, z - bell - 0.35, z - bell, 0.22, plain, trim);
    if (church) band(s, at, h, sides, turn, foot - 0.3, foot, 0.18, plain, trim);
  }
  band(s, at, h, sides, turn, z - 0.5, z, 0.32, plain, trim);
  TOPS[top]({ s, at, h, z, rise, sides, turn, roof, trim, plain, detail, belfry, dome, tone, mast });
};
export const portico = (
  s: Sheet,
  { at: [x, y], face, wide, columns, high, pediment, square, ground }: PorticoSpec,
  { plain, trim, roof }: Kit,
  detail: boolean,
) => {
  const t = (face * Math.PI) / 180,
    n = [Math.cos(t), Math.sin(t), 0],
    deep = 2.6,
    at = (u: number, d: number, z: number): Point => [x + n[0] * d - n[1] * u, y + n[1] * d + n[0] * u, z],
    out = wide / 2 + 0.9,
    foot = Math.max(ground, 0) + 0.75,
    beam = high - 1.6,
    r = Math.min(0.8, wide / columns / 3.4),
    top = high + 0.1,
    peak = top + out * 0.34;
  s.bar(
    at(0, -0.4, foot / 2 - 1.5),
    at(0, deep + 1, foot / 2 - 1.5),
    out * 2 + 0.4,
    "granite",
    [0, 0, 1],
    foot + 3,
    trim,
  );
  if (detail)
    for (let k = 1; k < 4; k += 1)
      s.bar(
        at(0, deep + 1 + k * 0.34 - 0.17, foot - k * 0.19 - 0.6),
        at(0, deep + 1 + k * 0.34 + 0.17, foot - k * 0.19 - 0.6),
        out * 1.6,
        "granite",
        [0, 0, 1],
        1.2,
        trim,
      );
  s.bar(
    at(0, -0.4, (beam + top) / 2),
    at(0, deep + 0.6, (beam + top) / 2),
    out * 2,
    plain,
    [0, 0, 1],
    top - beam,
    trim,
  );
  for (let k = 0; k < columns; k += 1) {
    const u = -wide / 2 + (wide * (k + 0.5)) / columns,
      p = at(u, deep - r * 0.4, 0).slice(0, 2);
    if (square) s.bar([...p, foot], [...p, beam], r * 1.8, plain, n, r * 1.8, trim);
    else
      lathe(
        s,
        p,
        [
          [r * 1.25, foot],
          [r * 1.02, foot + 0.6],
          [r * 0.84, beam - 0.8],
          [r * 1.25, beam],
        ],
        detail ? 12 : 6,
        face,
        "plaster",
        trim,
        true,
      );
  }
  if (!pediment) return;
  s.put(
    "solid",
    [at(-out, deep + 0.5, top), at(out, deep + 0.5, top), at(0, deep + 0.5, peak)],
    n,
    [none, none, none],
    "plaster",
    trim,
  );
  for (const e of [-1, 1]) {
    const a = at(e * (out + 0.3), deep + 0.8, top - 0.1),
      b = at(0, deep + 0.8, peak + 0.15),
      c = at(0, -4, peak + 0.15),
      d = at(e * (out + 0.3), -4, top - 0.1),
      up = unit([(-n[1] * e * (peak - top)) / 1, (n[0] * e * (peak - top)) / 1, out]);
    const p = [a, b, c, d],
      q = [
        [0, 0, 9, -9],
        [out, 0, 9, -9],
        [out, 6, 9, -9],
        [0, 6, 9, -9],
      ];
    s.put("solid", e < 0 ? p : p.reverse(), up, e < 0 ? q : q.reverse(), roofLook(roof), roofTone(roof));
    if (detail)
      s.bar(at(e * (out + 0.3), deep + 0.7, top + 0.05), at(0, deep + 0.7, peak + 0.3), 0.3, "plaster", n, 0.35, trim);
  }
};
interface GreatWindowSpec {
  at: Point;
  n: Point;
  half: number;
  high: number;
  peak: number;
  low: number;
}
export const greatWindow = (
  s: Sheet,
  { at: [x, y], n, half, high, peak, low }: GreatWindowSpec,
  { trim, round }: { trim: number[]; round: boolean },
  detail: boolean,
) => {
  const slope = (peak - high) / half,
    h = Math.min(3.2, half * 0.42),
    rise = (round ? 1 : 1.562) * h,
    top = Math.min(high + 0.5 * (peak - high), peak - h * slope * 0.75 - 0.7),
    sill = Math.max(low, high * 0.4),
    spring = top - rise;
  if (h < 0.9 || spring - sill < 0.4) return false;
  const p = (u: number, z: number, d: number): Point => [x + n[0] * d - n[1] * u, y + n[1] * d + n[0] * u, z],
    arc = Array.from({ length: detail ? 9 : 5 }, (_, k, m = detail ? 8 : 4) => {
      const e = k / m;
      if (round) return [Math.cos((e * Math.PI) / 2) * h, Math.sin((e * Math.PI) / 2) * h];
      const t = e * Math.acos(0.72 / 1.72);
      return [(Math.cos(t) * 1.72 - 0.72) * h, Math.sin(t) * 1.72 * h];
    }),
    outline = (g: number): Point[] => {
      const f = (h + g) / h,
        side = arc.map(([u, v]) => [u * f, spring + v * f]);
      return [
        [-h - g, sill - g],
        [h + g, sill - g],
        ...side,
        ...side
          .slice(0, -1)
          .reverse()
          .map(([u, z]) => [-u, z]),
      ];
    };
  s.put(
    "solid",
    outline(0.34).map(([u, z]) => p(u, z, 0.09)),
    [...n, 0],
    outline(0.34).map(() => none),
    "plaster",
    trim,
  );
  s.put(
    "solid",
    outline(0).map(([u, z]) => p(u, z, 0.13)),
    [...n, 0],
    outline(0).map(([u, z]) => [u + h, z - sill, h * 2, top - sill]),
    "curtain:5",
    undefined,
  );
  if (!detail) return true;
  const bars = Math.max(1, Math.round(h * 1.6) - 1);
  for (let k = 1; k <= bars; k += 1) {
    const u = -h + (2 * h * k) / (bars + 1);
    s.bar(p(u, sill, 0.16), p(u, spring + 0.1 * h, 0.16), 0.14, "plaster", [...n, 0], 0.12, trim);
  }
  s.bar(p(-h, spring, 0.16), p(h, spring, 0.16), 0.14, "plaster", [...n, 0], 0.12, trim);
  const c = spring + (round ? 0.45 : 0.6) * h,
    r = 0.36 * h;
  for (let k = 0; k < 12; k += 1) {
    const [a, b] = [k, k + 1].map((q) => (q / 6) * Math.PI);
    s.bar(
      p(Math.cos(a) * r, c + Math.sin(a) * r, 0.16),
      p(Math.cos(b) * r, c + Math.sin(b) * r, 0.16),
      0.12,
      "plaster",
      [...n, 0],
      0.12,
      trim,
    );
  }
  return true;
};
interface ButtressOptions {
  look: Look;
  plain: string;
  tone?: number[];
  trim: number[];
  flat?: boolean;
}
const REVEAL = 0.06,
  THINNEST = 0.15,
  WIDE = { buttress: 0.86, flat: 0.8 };
export const standing = (long: number, look: Look, wide: number): [number, number][] => {
  const row = rowOfLook(String(look));
  if (!row) return [];
  const open = columns(long, row);
  return Array.from({ length: open.length + 1 }, (_, k) => k).flatMap((k): [number, number][] => {
    const left = k ? open[k - 1][1] + REVEAL : 0,
      right = k < open.length ? open[k][0] - REVEAL : long,
      w = Math.min(wide, right - left);
    if (w < THINNEST) return [];
    const at = k === 0 ? 0 : k === open.length ? long : (open[k - 1][1] + open[k][0]) / 2,
      u = Math.min(right - w, Math.max(left, at - w / 2));
    return [[u, w]];
  });
};
export const buttresses = (s: Sheet, w: Wall, { look, plain, tone, trim, flat = false }: ButtressOptions) => {
  const long = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]),
    high = Math.min(w.a[2], w.b[2]),
    low = Math.max(...w.down);
  if (high - low < 4 || Math.abs(w.a[2] - w.b[2]) > 0.05) return;
  const most = flat ? WIDE.flat : WIDE.buttress;
  for (const [left, wide] of standing(long, look, most)) {
    const t = (left + wide / 2) / long,
      k = wide / most,
      p = (d: number): Point => [
        w.a[0] + (w.b[0] - w.a[0]) * t + w.n[0] * d,
        w.a[1] + (w.b[1] - w.a[1]) * t + w.n[1] * d,
      ],
      q = [...w.n, 0];
    if (flat) {
      s.bar([...p(0.1), low], [...p(0.1), high - 0.6], 0.6 * k, plain, q, 0.28 * k, tone);
      s.bar([...p(0.14), high - 0.95], [...p(0.14), high - 0.6], 0.8 * k, plain, q, 0.4 * k, trim);
      continue;
    }
    s.bar([...p(0.42), low], [...p(0.42), low + (high - low) * 0.6], 0.72 * k, plain, q, 1 * k, tone);
    s.bar(
      [...p(0.25), low + (high - low) * 0.6],
      [...p(0.25), low + (high - low) * 0.88],
      0.62 * k,
      plain,
      q,
      0.6 * k,
      tone,
    );
    s.bar(
      [...p(0.45), low + (high - low) * 0.6],
      [...p(0.45), low + (high - low) * 0.6 + 0.12],
      0.86 * k,
      plain,
      q,
      1.1 * k,
      trim,
    );
  }
};
interface CopingOptions {
  out: number;
  tall: number;
  look: Look;
  trim: number[];
}
export const coping = (s: Sheet, w: Wall, { out, tall, look, trim }: CopingOptions) => {
  if (Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) < 0.8) return;
  const level = Math.abs(w.a[2] - w.b[2]) < 0.05,
    at = ([x, y, z]: number[]): Point => [
      x + w.n[0] * (level ? out / 2 : 0),
      y + w.n[1] * (level ? out / 2 : 0),
      z - (level ? tall / 2 - 0.02 : -0.12),
    ];
  s.bar(at(w.a), at(w.b), level ? out : 0.6, look, [0, 0, 1], level ? tall : 0.3, trim);
};
const chimneys = (
  s: Sheet,
  { ring, high, peak }: { ring: Point[]; high: number; peak: number },
  count: number,
  turn: number,
  { tone, trim, plain }: { tone?: number[]; trim: number[]; plain: string },
) => {
  const edges = pairs(ring).filter(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]) > 6);
  for (let k = 0; k < Math.min(count, edges.length); k += 1) {
    const [a, b] = edges[Math.floor(((k + 0.5) / count) * edges.length)],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      t = 0.32 + 0.36 * ((k * 0.618 + 0.2) % 1),
      n = [(b[1] - a[1]) / l, (a[0] - b[0]) / l, 0],
      p = [a[0] + (b[0] - a[0]) * t - n[0] * 2.2, a[1] + (b[1] - a[1]) * t - n[1] * 2.2],
      z = Math.max(high + 2.4, peak + 0.9);
    s.bar([...p, high - 1], [...p, z], 1.5, plain, n, 0.85, tone);
    s.bar([...p, z], [...p, z + 0.25], 1.8, plain, n, 1.15, trim);
  }
};
const calm = (c: number[]): number[] => {
  const grey = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
  return c.map((v) => +(v + (grey - v) * 0.35).toFixed(4));
};
const linear = (hex: string): number[] =>
  [1, 3, 5].map((k) => {
    const v = Number.parseInt(hex.slice(k, k + 2), 16) / 255;
    return +(v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).toFixed(4);
  });
const GREEN = linear("#6f9c86"),
  TIN = linear("#c3c6c8");
const GLASS: Record<string, string> = { curtain: "curtain:0", silver: "silver" };
const STYLES: Record<string, Style> = styles;
type Dress = Partial<Style>;
interface OldPart {
  ring: Point[];
  holes: Point[][];
  eaves: number;
  top: number;
  min: number;
  tris: Point[][];
  deck: Point[][];
  glass: Point[][];
  panes: Point[][];
  lip: Point[][];
  kind: string;
  part: string;
}
interface OldBuilding {
  own: number;
  name: string;
  file: string;
  base: number;
  style: string;
  floors: number;
  turn: number;
  dress?: Dress;
  parts: OldPart[];
  towers: TowerSpec[];
  porticos: PorticoSpec[];
  gables?: GableSpec[] | true;
}
export const dressed = (r: OldBuilding, photo?: string) => {
  const st: Style = { ...STYLES[r.style], ...(photo && { paint: [photo] }), ...r.dress },
    pick = (l: string[], k: number): string => l[Math.floor(((r.own * 0.61803 + k * 0.37) % 1) * l.length)],
    made = st.made,
    plain = `masonry:${made}`,
    look =
      r.floors === 0
        ? plain
        : st.look in GLASS
          ? GLASS[st.look]
          : ["ashlar", "masonry"].includes(st.look)
            ? plain
            : `${st.look}:${made + (st.round ? 4 : 0)}`,
    tone = st.look in GLASS ? undefined : calm(linear(pick(st.paint, 0))),
    trim = linear(st.trim),
    over = linear(pick(st.tiles, 1)),
    church = /church/.test(r.style);
  const kit: Kit = {
    look: church ? `hall:${made + (st.round ? 4 : 0)}` : look,
    plain,
    belfry: `${church ? "belfry" : st.look === "curtain" ? "curtain" : "arches"}:${made + (st.round && church ? 4 : 0)}`,
    trim,
    tone,
    roof: [st.roof, over],
    dome: st.roof === "copper" ? over : linear("#7a9c7f"),
    church,
    round: Boolean(st.round),
  };
  const parts = r.parts.map((p) => ({
    ring: p.ring,
    holes: p.holes,
    measured: [0, p.eaves, p.top],
    height: p.eaves,
    min: p.min > 0 ? p.min : undefined,
    ready: [...p.tris, ...p.deck, ...p.glass],
    tris: p.tris,
    deck: p.deck,
    glassTop: p.glass,
    panes: p.panes,
    lip: p.lip,
    kind: p.kind,
    body: p.part,
    eaves: p.eaves,
    peak: p.top,
    look: p.part === "aisle" || p.part === "nave" ? kit.look : look,
    tone,
    dormers:
      st.dormers && ["chateau", "hip", "mansard"].includes(p.kind)
        ? { every: st.dormers, wide: 1.5, high: 1.7, above: 5 }
        : undefined,
  }));
  return {
    own: r.own,
    name: r.name,
    file: `old-${r.file}`,
    base: r.base,
    plain: look,
    cover: st.roof,
    tones: { [st.roof]: over },
    kit,
    old: r,
    crown: st.crenel ? {} : undefined,
    buttress: st.buttress && church,
    pilasters: st.pilasters,
    stacks: st.chimneys ?? 0,
    parts,
  };
};
const capped = (roof: string, kit: Kit): Roof =>
  roof === "tin" ? ["metal", TIN] : ["copper", kit.roof[0] === "copper" ? kit.roof[1] : GREEN];
interface Made {
  old: OldBuilding;
  kit: Kit;
  parts: (OldPart & {
    measured: number[];
    height: number;
    min: number | undefined;
    ready: Point[][];
    glassTop: Point[][];
    body: string;
    peak: number;
    look: string;
    tone: number[] | undefined;
    dormers: { every: number; wide: number; high: number; above: number } | undefined;
  })[];
  stacks: number;
}
export const finish = (s: Sheet, { old, kit, parts, stacks }: Made, detail: boolean) => {
  for (const t of old.towers)
    tower(
      s,
      { ...t, turn: old.turn, floors: !kit.church && Math.abs(t.eaves - parts[0].eaves) < 3 ? old.floors : 0 },
      t.roof ? { ...kit, roof: capped(t.roof, kit), dome: roofTone(capped(t.roof, kit)) } : kit,
      detail,
    );
  for (const p of old.porticos) portico(s, p, kit, detail);
  const coat: Coat = {
    plain: kit.plain,
    trim: kit.trim,
    tone: kit.tone,
    roof: [roofLook(kit.roof), roofTone(kit.roof)],
  };
  for (const p of old.gables === true ? ends(parts[0]) : (old.gables ?? [])) gable(s, p, coat, detail);
  for (const p of parts) {
    for (const t of p.lip)
      s.put(
        "solid",
        t,
        normalOf(t),
        t.map(() => none),
        kit.plain,
        kit.tone,
      );
    for (const t of p.panes)
      s.put(
        "solid",
        t,
        normalOf(t),
        t.map(([x, y, z]) => [Math.hypot(x, y) % 97, z, 97, 97]),
        "curtain:3",
        undefined,
      );
  }
  if (detail && stacks)
    chimneys(
      s,
      { ring: parts[0].ring, high: parts[0].eaves, peak: Math.min(parts[0].peak, parts[0].eaves + 5) },
      stacks,
      old.turn,
      kit,
    );
};
const normalOf = ([a, b, c]: Point[]): Point => {
  const u = b.map((v, k) => v - a[k]),
    w = c.map((v, k) => v - a[k]);
  return unit([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]);
};
export const stands = (
  {
    old,
    parts,
  }: { old: { towers: TowerSpec[]; porticos: PorticoSpec[] }; parts: { ready: Point[][]; peak: number }[] },
  { at }: { at: number[] },
  [ox, oy]: number[],
) => {
  const high = ([x, y]: number[], r: number): number => {
    let z = -Infinity;
    for (let k = 0; k < at.length; k += 3)
      if (Math.hypot(at[k] + ox - x, oy - at[k + 2] - y) < r) z = Math.max(z, at[k + 1]);
    return z;
  };
  const found = <T>(list: T[], test: (item: T) => boolean): [number, number] => [list.filter(test).length, list.length];
  return {
    towers: found(
      old.towers,
      (t) =>
        high(t.at, t.size) >= t.eaves + (["flat", "lantern-glass", "crenel"].includes(t.top) ? -0.8 : t.rise - 0.1),
    ),
    porticos: found(old.porticos, (p) => {
      const t = (p.face * Math.PI) / 180;
      return high([p.at[0] + Math.cos(t) * 2.6, p.at[1] + Math.sin(t) * 2.6], p.wide / 2 + 1.5) >= p.high;
    }),
    roofs: found(parts, (p) => p.ready.length > 0 && Math.max(...p.ready.flat().map((q) => q[2])) >= p.peak - 0.1),
  };
};
