import { frameOf, pen } from "./classic.ts";
import { type sheet, unit } from "./sheet.ts";

type Point = number[];
type Look = string | number;
interface BandOptions {
  cap?: [Look, number[] | undefined];
  closed?: boolean;
  under?: boolean;
}
interface Outcome {
  at: (u: number, v: number) => Point;
  out: (u: number, v: number) => Point;
}
export interface SkinOptions {
  turn?: number;
  seed?: number;
  peak?: number;
  rough?: number;
  sunk?: number;
  lean?: number[];
}
type Sheet = ReturnType<typeof sheet>;

const FLAT = frameOf(0, [0, 0]);
export const penOf = (s: Sheet) => pen(s, FLAT);
export const sideways = (line: Point[]): Point[] =>
  line.map((p, k) => {
    const [a, b] = [line[Math.max(0, k - 1)], line[Math.min(line.length - 1, k + 1)]],
      n = [
        [a, p],
        [p, b],
      ].map(([q, r]): Point | null => {
        const l = Math.hypot(r[0] - q[0], r[1] - q[1]);
        return l < 1e-6 ? null : [(r[1] - q[1]) / l, (q[0] - r[0]) / l];
      }),
      [u, v] = [n[0] ?? n[1], n[1] ?? n[0]];
    if (!u || !v) throw new Error("no side");
    const f = 1 / Math.max(0.4, 1 + u[0] * v[0] + u[1] * v[1]);
    return [(u[0] + v[0]) * f, (u[1] + v[1]) * f];
  });
export const lengths = (line: Point[]): number[] =>
  line.reduce<number[]>((out, p, k) => {
    out.push(k ? out[k - 1] + Math.hypot(p[0] - line[k - 1][0], p[1] - line[k - 1][1]) : 0);
    return out;
  }, []);
const closedRing = (line: Point[]): Point[] => {
  const pre = line.at(-2);
  if (!pre) throw new Error("no point");
  return [pre, ...line, line[1]];
};
const lengthOf = (far: number[]): number => {
  const last = far.at(-1);
  if (!last) throw new Error("no length");
  return last;
};
export const band = (
  s: Sheet,
  line: Point[],
  [e0, e1]: number[],
  [z0, z1]: number[],
  look: Look,
  tone: number[] | undefined,
  { cap = [look, tone], closed = false, under = false }: BandOptions = {},
) => {
  const d = penOf(s),
    n = sideways(closed ? closedRing(line) : line).slice(...(closed ? [1, -1] : [0])),
    far = lengths(line),
    at = (k: number, e: number, z: number) => [line[k][0] + n[k][0] * e, line[k][1] + n[k][1] * e, line[k][2] + z],
    long = lengthOf(far);
  for (let k = 1; k < line.length; k += 1) {
    const [a, b] = [k - 1, k],
      [u, v] = [far[a], far[b]],
      m = unit([n[a][0] + n[b][0], n[a][1] + n[b][1], 0]);
    if (v - u < 1e-3) continue;
    for (const [e, way] of [
      [e0, -1],
      [e1, 1],
    ])
      d.face(
        [at(a, e, z0), at(b, e, z0), at(b, e, z1), at(a, e, z1)],
        m.map((q) => q * way),
        look,
        tone,
        [
          [u, 0, long, 1],
          [v, 0, long, 1],
          [v, z1 - z0, long, 1],
          [u, z1 - z0, long, 1],
        ],
      );
    for (const [z, way] of under
      ? [
          [z1, 1],
          [z0, -1],
        ]
      : [[z1, 1]])
      d.face([at(a, e0, z), at(b, e0, z), at(b, e1, z), at(a, e1, z)], [0, 0, way], ...cap, [
        [u, e0, long, 1],
        [v, e0, long, 1],
        [v, e1, long, 1],
        [u, e1, long, 1],
      ]);
  }
  if (!closed)
    for (const [k, way] of [
      [0, -1],
      [line.length - 1, 1],
    ]) {
      const m = [-n[k][1] * way, n[k][0] * way, 0];
      d.face([at(k, e0, z0), at(k, e1, z0), at(k, e1, z1), at(k, e0, z1)], m, look, tone);
    }
};
const noise = (seed: number) => (a: number, b: number) => {
  const v = Math.sin(a * 12.9898 + b * 78.233 + seed * 37.719) * 43758.5453;
  return v - Math.floor(v);
};
export const skin = (
  [x, y, z]: Point,
  [long, deep, high]: Point,
  { turn = 0, seed = 1, peak = 1, rough = 0.16, sunk = 0.12, lean = [0, 0] }: SkinOptions = {},
) => {
  const r = noise(seed),
    t0 = (turn * Math.PI) / 180,
    waves = Array.from({ length: 5 }, (_, k) => [
      1 + Math.floor(r(k, 1) * 4),
      r(k, 2) * 6.3,
      ((r(k, 3) - 0.5) * 2) / (1 + k * 0.5),
      1 + r(k, 4) * 5,
    ]);
  const at = (u: number, v: number) => {
    const a = u * Math.PI * 2,
      low = Math.min(1, Math.max(0, v)),
      w = Math.sin(Math.acos(Math.min(1, Math.max(-0.35, low ** peak * 1.35 - 0.35)))),
      k =
        1 +
        rough *
          waves.reduce((sum, [n, off, much, up]) => sum + much * Math.cos(a * n + off + low * up), 0) *
          (1 - low * 0.5),
      c = Math.cos(a) * w * k * long * 0.53,
      q = Math.sin(a) * w * k * deep * 0.53;
    return [
      x + c * Math.cos(t0) - q * Math.sin(t0) + lean[0] * low,
      y + c * Math.sin(t0) + q * Math.cos(t0) + lean[1] * low,
      z - sunk + (high + sunk) * low * (1 + rough * 0.5 * Math.cos(a * 2 + waves[0][1]) * low * (1 - low) * 2),
    ];
  };
  const out = (u: number, v: number) => {
    const p = at(u, v),
      b = at(u + 0.01, v),
      c = at(u, Math.min(1, v + 0.01)),
      q = b.map((e, k) => e - p[k]),
      w = c.map((e, k) => e - p[k]);
    return unit([q[1] * w[2] - q[2] * w[1], q[2] * w[0] - q[0] * w[2], q[0] * w[1] - q[1] * w[0]]);
  };
  return { at, out };
};
export const boulder = (
  s: Sheet,
  place: Point,
  size: Point,
  tone: number[],
  detail: boolean,
  { look = "plaster", ...how }: SkinOptions & { look?: string } = {},
) => {
  const { at } = skin(place, size, how),
    d = penOf(s),
    [n, m] = detail ? [18, 9] : [7, 3],
    mid = [place[0], place[1], place[2] + size[2] * 0.4],
    shade = noise(how.seed ?? 1);
  for (let k = 0; k < n; k += 1)
    for (let q = 0; q < m; q += 1) {
      const p = [at(k / n, q / m), at((k + 1) / n, q / m), at((k + 1) / n, (q + 1) / m), at(k / n, (q + 1) / m)],
        c = p.reduce<number[]>((sum, v) => sum.map((e, i) => e + v[i] / 4), [0, 0, 0]),
        f = 0.86 + 0.28 * shade(k, q);
      const tri = (list: Point[]) => {
        const [a, b, e] = list,
          u = b.map((v, i) => v - a[i]),
          w = e.map((v, i) => v - a[i]),
          way = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
          l = Math.hypot(...way);
        if (l < 1e-5) return;
        const good = way[0] * (c[0] - mid[0]) + way[1] * (c[1] - mid[1]) + way[2] * (c[2] - mid[2]) > 0 ? 1 : -1;
        d.face(
          list,
          way.map((v) => (v / l) * good),
          look,
          tone.map((v) => v * f),
          list.map((v) => [v[0] + v[1], v[2], 1e6, 0]),
        );
      };
      tri([p[0], p[1], p[2]]);
      tri([p[0], p[2], p[3]]);
    }
};
export const groove = (
  s: Sheet,
  { at, out }: Outcome,
  path: Point[],
  wide: number,
  look: Look,
  tone: number[] | undefined,
  lift = 0.006,
) => {
  const d = penOf(s),
    p = path.map(([u, v]: Point) => {
      const n = out(u, v);
      return { p: at(u, v).map((c, k) => c + n[k] * lift), n };
    }),
    side = p.map(({ n }, k) => {
      const [a, b] = [p[Math.max(0, k - 1)].p, p[Math.min(p.length - 1, k + 1)].p],
        w = b.map((v, q) => v - a[q]);
      return unit([w[1] * n[2] - w[2] * n[1], w[2] * n[0] - w[0] * n[2], w[0] * n[1] - w[1] * n[0]]);
    });
  for (let k = 1; k < p.length; k += 1) {
    const e = (q: number, w: number) => p[q].p.map((c, i) => c + side[q][i] * w * wide * 0.5);
    d.face([e(k - 1, -1), e(k, -1), e(k, 1)], p[k].n, look, tone);
    d.face([e(k - 1, -1), e(k, 1), e(k - 1, 1)], p[k].n, look, tone);
  }
};
