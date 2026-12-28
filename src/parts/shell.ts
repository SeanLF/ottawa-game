import { ShapeUtils, Vector2 } from "three";
import { cross, dot, type sheet, unit } from "./sheet.ts";

type Sheet = ReturnType<typeof sheet>;
type Point = number[];
type Look = string | number;
type Kind = "solid" | "glass";
interface LevelOptions {
  under?: boolean;
  holes?: Point[][];
}
interface UprightOptions {
  closed?: boolean;
  each?: boolean;
  sheet?: number;
  kind?: Kind;
  back?: boolean;
}
interface BodyOptions {
  top?: [Look, number[] | undefined] | null;
  under?: [Look, number[] | undefined] | null;
  holes?: Point[][];
}
interface ShowcaseOptions {
  rim?: number;
  deep?: number;
  look?: Look;
  tone?: number[];
  pane?: Look;
  top?: [Look, number[] | undefined];
}

const minus = (a: Point, b: Point) => a.map((v, k) => v - b[k]),
  size = (ring: Point[]) =>
    ring.reduce((n, [x, y], k) => {
      const [u, v] = ring[(k + 1) % ring.length];
      return n + x * v - u * y;
    }, 0) / 2;
export const range = (n: number) => Array.from({ length: n }, (_, k) => k);
export const against = (ring: Point[]) => (size(ring) < 0 ? [...ring].reverse() : ring);
export const facing = (
  s: Sheet,
  points: Point[],
  n: Point,
  look: Look,
  tone: number[] | undefined,
  wall: number[][] = points.map(([x, y]) => [x, y, 9, 1]),
  kind: Kind = "solid",
) => {
  const back = dot(cross(minus(points[1], points[0]), minus(points[2], points[0])), n) < 0,
    turn = (l: Point[]) => (back ? [...l].reverse() : l);
  s.put(kind, turn(points), unit(n), turn(wall), look, tone);
};
export const draped = (s: Sheet, net: Point[][], look: Look, tone: number[] | undefined) => {
  const rows = net.length,
    wide = net[0].length,
    far = net[0].reduce<number[]>((out, p, k) => {
      out.push(k ? out[k - 1] + Math.hypot(p[0] - net[0][k - 1][0], p[1] - net[0][k - 1][1]) : 0);
      return out;
    }, []),
    farEnd = far.at(-1),
    way = (r: number, k: number) =>
      unit(
        cross(
          minus(net[r][Math.min(wide - 1, k + 1)], net[r][Math.max(0, k - 1)]),
          minus(net[Math.min(rows - 1, r + 1)][k], net[Math.max(0, r - 1)][k]),
        ),
      );
  if (!farEnd) throw new Error("no length");
  const ups = net.map((row, r) => row.map((_, k) => way(r, k)));
  for (const r of range(rows - 1))
    for (const k of range(wide - 1)) {
      const at = [
          [r, k],
          [r, k + 1],
          [r + 1, k + 1],
          [r + 1, k],
        ],
        p = at.map(([a, b]) => net[a][b]);
      s.put(
        "solid",
        p,
        unit(cross(minus(p[1], p[0]), minus(p[3], p[0]))),
        at.map(([a, b]) => [far[b], net[a][b][2], farEnd, 1]),
        look,
        tone,
        at.map(([a, b]) => ups[a][b]),
      );
    }
};
export const level = (
  s: Sheet,
  ring: Point[],
  z: number | ((x: number, y: number) => number),
  look: Look,
  tone: number[] | undefined,
  { under = false, holes = [] }: LevelOptions = {},
) => {
  const all = [ring, ...holes].flat(),
    v = (l: Point[]) => l.map(([x, y]) => new Vector2(x, y));
  for (const t of ShapeUtils.triangulateShape(v(ring), holes.map(v)))
    facing(
      s,
      t.map((k) => [all[k][0], all[k][1], typeof z === "function" ? z(all[k][0], all[k][1]) : z]),
      [0, 0, under ? -1 : 1],
      look,
      tone,
    );
};
export const upright = (
  s: Sheet,
  line: Point[],
  z0: number | ((x: number, y: number) => number),
  z1: number | ((x: number, y: number) => number),
  look: Look,
  tone: number[] | undefined,
  { closed = false, each = false, sheet = 0, kind = "solid", back = false }: UprightOptions = {},
) => {
  const all = closed ? [...line, line[0]] : line,
    h = (z: number | ((x: number, y: number) => number), p: Point) => (typeof z === "function" ? z(p[0], p[1]) : z);
  let u = 0;
  const long = all.slice(1).reduce((n, b, k) => n + Math.hypot(b[0] - all[k][0], b[1] - all[k][1]), 0);
  for (const k of range(all.length - 1)) {
    const [a, b] = [all[k], all[k + 1]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 0.02) continue;
    const [p, q, r, t] = [h(z0, a), h(z0, b), h(z1, b), h(z1, a)],
      n = [((b[1] - a[1]) / l) * (back ? -1 : 1), ((a[0] - b[0]) / l) * (back ? -1 : 1), 0],
      [u0, u1, w, foot, high]: number[] = sheet
        ? [u, u + l, long, p, sheet]
        : each || kind === "glass"
          ? [0, l, l, Math.min(p, q), kind === "glass" ? 3 : Math.max(r, t) - Math.min(p, q)]
          : [u, u + l, long, 0, 1];
    facing(
      s,
      [
        [a[0], a[1], p],
        [b[0], b[1], q],
        [b[0], b[1], r],
        [a[0], a[1], t],
      ],
      n,
      look,
      tone,
      [
        [u0, p - foot, w, high],
        [u1, q - foot, w, high],
        [u1, r - foot, w, high],
        [u0, t - foot, w, high],
      ],
      kind,
    );
    u += l;
  }
};
export const body = (
  s: Sheet,
  ring: Point[],
  z0: number,
  z1: number,
  look: Look,
  tone: number[] | undefined,
  { top = [look, tone], under = null, holes = [] }: BodyOptions = {},
) => {
  upright(s, against(ring), z0, z1, look, tone, { closed: true });
  if (top) level(s, ring, z1, top[0], top[1], { holes });
  if (under) level(s, ring, z0, under[0], under[1], { under: true });
};
export const clear = (
  s: Sheet,
  line: Point[],
  z: number,
  high: number,
  fine: boolean,
  cap: number[] = [0.2, 0.21, 0.21],
) => {
  upright(s, line, z, z + high, 3, undefined, { kind: "glass" });
  if (fine)
    for (const k of range(line.length - 1)) {
      const [a, b] = [line[k], line[k + 1]];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.05)
        s.bar([a[0], a[1], z + high], [b[0], b[1], z + high], 0.05, "steel", [0, 0, 1], 0.04, cap);
    }
};
export const rounded = (ring: Point[], cuts: number | number[], n = 5): Point[] =>
  ring.flatMap((p, k) => {
    const [a, b] = [ring.at(k - 1), ring[(k + 1) % ring.length]];
    if (!a || !b) throw new Error("no point");
    const reach = (q: Point) => Math.hypot(q[0] - p[0], q[1] - p[1]),
      d = Math.min(Array.isArray(cuts) ? cuts[k] : cuts, 0.46 * reach(a), 0.46 * reach(b)),
      [e, f] = [a, b].map((q) => [0, 1].map((i) => p[i] + ((q[i] - p[i]) * d) / reach(q)));
    return range(n + 1).map((m) => {
      const t = m / n;
      return [0, 1].map((i) => e[i] * (1 - t) ** 2 + 2 * p[i] * t * (1 - t) + f[i] * t * t);
    });
  });
export const pieces = (line: Point[], step: number): Point[] =>
  line.flatMap((a, k) => {
    const b = line[k + 1];
    if (!b) return [a];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    return range(n).map((m) => [0, 1].map((i) => a[i] + ((b[i] - a[i]) * m) / n));
  });
export const smooth = (ring: Point[], each = 4): Point[] =>
  ring.flatMap((b, k) => {
    const a = ring.at(k - 1);
    if (!a) throw new Error("no point");
    const [c, d] = [ring[(k + 1) % ring.length], ring[(k + 2) % ring.length]];
    return range(each).map((n) => {
      const t = n / each;
      return [0, 1].map(
        (i) =>
          0.5 *
          (2 * b[i] +
            (c[i] - a[i]) * t +
            (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t +
            (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t ** 3),
      );
    });
  });
export const showcase = (
  s: Sheet,
  frame: (u: number, v: number) => Point,
  [u0, u1]: number[],
  [v0, v1]: number[],
  [z0, z1]: number[],
  { rim = 0.8, deep = 0.7, look = "bronze", tone, pane = "curtain:7", top = [look, tone] }: ShowcaseOptions,
) => {
  const at = (u: number, v: number, z: number) => [...frame(u, v), z],
    out = minus(at(0, 1, 0), at(0, 0, 0)),
    side = minus(at(1, 0, 0), at(0, 0, 0)),
    minusOf = (n: Point) => n.map((v) => -v),
    [a, b, c, d] = [u0 + rim, u1 - rim, z0 + rim, z1 - rim],
    w = v1 - deep;
  facing(s, [at(u0, v0, z1), at(u1, v0, z1), at(u1, v1, z1), at(u0, v1, z1)], [0, 0, 1], ...top);
  facing(s, [at(u0, v0, z0), at(u1, v0, z0), at(u1, v1, z0), at(u0, v1, z0)], [0, 0, -1], look, tone);
  const sideFaces: [number, Point][] = [
      [u0, minusOf(side)],
      [u1, side],
    ],
    frames: [number, number, number, number][] = [
      [u0, u1, z0, c],
      [u0, u1, d, z1],
      [u0, a, c, d],
      [b, u1, c, d],
    ],
    innerFaces: [number, Point][] = [
      [a, side],
      [b, minusOf(side)],
    ];
  for (const [u, n] of sideFaces)
    facing(s, [at(u, v0, z0), at(u, v1, z0), at(u, v1, z1), at(u, v0, z1)], n, look, tone);
  for (const [p, q, r, t] of frames)
    facing(s, [at(p, v1, r), at(q, v1, r), at(q, v1, t), at(p, v1, t)], out, look, tone);
  for (const [u, n] of innerFaces) facing(s, [at(u, w, c), at(u, v1, c), at(u, v1, d), at(u, w, d)], n, look, tone);
  for (const [z, n] of [
    [c, 1],
    [d, -1],
  ])
    facing(s, [at(a, w, z), at(b, w, z), at(b, v1, z), at(a, v1, z)], [0, 0, n], look, tone);
  const l = b - a,
    h = d - c;
  facing(s, [at(a, w, c), at(b, w, c), at(b, w, d), at(a, w, d)], out, pane, undefined, [
    [0, 0, l, h],
    [l, 0, l, h],
    [l, h, l, h],
    [0, h, l, h],
  ]);
};
export const shrub = (s: Sheet, [x, y, z]: Point, r: number, seed: number, fine: boolean) => {
  const n = fine ? 8 : 4,
    dice = (k: number) => {
      const v = Math.sin(seed * 12.99 + k * 78.23) * 43758.55;
      return v - Math.floor(v);
    };
  const net = (
    fine
      ? [
          [0.95, 0],
          [1.06, 0.35],
          [0.86, 0.72],
          [0.46, 0.96],
          [0.02, 1.02],
        ]
      : [
          [1, 0],
          [0.8, 0.7],
          [0.02, 1],
        ]
  ).map(([f, h], row) =>
    range(n + 1).map((k) => {
      const j = k % n,
        t = ((j + 0.6 * dice(j)) / n) * Math.PI * 2,
        q = r * f * (0.82 + 0.36 * dice(j));
      return [x + Math.cos(t) * q, y + Math.sin(t) * q, z + h * r * (0.9 + 0.2 * dice(j + 30))];
    }),
  );
  draped(s, net, "grass", [0.055 + 0.04 * dice(3), 0.105 + 0.05 * dice(4), 0.03]);
};
