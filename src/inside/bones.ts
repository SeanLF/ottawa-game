import * as THREE from "three";
import type { Tools } from "./joinery.ts";
import type { Mason } from "./mason.ts";
import type { Point } from "./plan.ts";
import type { Spot, Tint } from "./shell.ts";
import table from "./bones.json" with { type: "json" };

/** A place on an animal: metres ahead, up and to its left. */
type Joint = readonly number[];
type V3 = [number, number, number];
interface Run {
  /** Up to which point of the spine. */ to: number /** How many vertebrae. */;
  n: number;
  thick: Joint /** How high the spines stand on them. */;
  spines: Joint /** How long the bones hang under them. */;
  under?: Joint;
  ribs?: { long: Joint; wide: Joint; slant: number };
}
interface Foot {
  n: number;
  long: number;
  spread: number;
  claw: number;
  thick: number;
  bones: number /** The way it points, degrees to its left. */;
  turn?: number /** How far the toes fall over their length. */;
  down?: number;
}
interface Limb {
  joints: Joint[];
  thick: number[];
  foot?: Foot /** Whether the other side has the same one. */;
  both: boolean;
  twin?: { joint: number[]; off: number[]; thick: number };
}
interface Slab {
  points: Joint[];
  left: number;
  thick: number;
}
interface Skull {
  long: number;
  tilt: number;
  outline: Joint[];
  holes: number[][];
  wide: Joint[];
  jaw: Joint[];
  open: number;
  teeth: Joint[];
  horns?: { line: Joint[]; thick: number; both: boolean }[];
  frill?: { lean: number; outline: Joint[]; hole: number[]; spikes: number[][] };
}
export interface Animal {
  tone: number[];
  spine: Joint[];
  runs: Run[];
  limbs: Limb[];
  slabs: Slab[];
  skull: Skull;
  posts: Joint[];
  shell?: { half: number[]; ribs: number };
}
export const ANIMALS = table.animals as unknown as Record<string, Animal>;

const mix = (a: number, b: number, u: number): number => a + (b - a) * u,
  of = (pair: Joint, u: number): number => mix(pair[0], pair[1] ?? pair[0], u),
  v3 = (j: Joint): V3 => [j[0], j[1], j[2] ?? 0],
  minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  long = (a: V3): number => Math.hypot(...a),
  unit = (a: V3): V3 => {
    const l = long(a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
const shade = (t: Tint, k: number): Tint => [t[0] * k, t[1] * k, t[2] * k],
  spin = (k: number): number => {
    const s = Math.sin(k * 127.1 + 3.7) * 43758.5453;
    return s - Math.floor(s);
  };
/** A smooth line through all its points, `each` steps between two of them. */
export const curve = (points: readonly Joint[], each = 12): V3[] => {
  const p = points.map(v3),
    out: V3[] = [];
  for (let k = 1; k < p.length; k += 1) {
    const [a, b, c, d] = [p[Math.max(0, k - 2)], p[k - 1], p[k], p[Math.min(p.length - 1, k + 1)]];
    for (let j = 0; j < each; j += 1) {
      const t = j / each;
      out.push(
        [0, 1, 2].map(
          (q) =>
            0.5 *
            (2 * b[q] +
              (c[q] - a[q]) * t +
              (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t +
              (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3),
        ) as V3,
      );
    }
  }
  out.push(p[p.length - 1]);
  return out;
};
/** The places of n + 1 marks that lie equally far apart on a line. */
export const evenly = (line: readonly V3[], n: number): V3[] => {
  const far = [0];
  for (let k = 1; k < line.length; k += 1) far.push(far[k - 1] + long(minus(line[k], line[k - 1])));
  const all = far[far.length - 1];
  let j = 1;
  return Array.from({ length: n + 1 }, (_, k): V3 => {
    const s = (all * k) / n;
    while (j < line.length - 1 && far[j] < s) j += 1;
    const u = (s - far[j - 1]) / (far[j] - far[j - 1] || 1);
    return plus(line[j - 1], minus(line[j], line[j - 1]), u);
  });
};

/** The pen of a skeleton: everything is given in metres ahead, up and to the left of the animal. */
const pen = (m: Mason, put: (p: V3) => Spot) => {
  /** A round bone along a line, so thick at each point; flat when `deep` is not one. */
  const tube = (
    line: readonly V3[],
    thick: readonly number[],
    tint: Tint,
    n = 6,
    deep = 1,
    side: V3 = [0, 0, 1],
  ): void => {
    m.sheet(
      line.map((p, k) => {
        const t = unit(minus(line[Math.min(line.length - 1, k + 1)], line[Math.max(0, k - 1)])),
          a = unit(
            Math.abs(t[0] * side[0] + t[1] * side[1] + t[2] * side[2]) > 0.96 ? cross(t, [0, 1, 0]) : cross(t, side),
          ),
          b = cross(t, a);
        return Array.from({ length: n }, (_, j): Spot => {
          const w = (2 * Math.PI * j) / n;
          return put(plus(plus(p, a, Math.cos(w) * thick[k]), b, Math.sin(w) * thick[k] * deep));
        });
      }),
      (k) => shade(tint, k === 0 || k === line.length - 1 ? 0.62 : 1),
      undefined,
      true,
    );
  };
  /** A long bone with two heads. */
  const KNOB: Joint[] = [
      [0, 0.55],
      [0.04, 1.18],
      [0.12, 1.02],
      [0.26, 0.66],
      [0.5, 0.56],
      [0.76, 0.66],
      [0.94, 1.18],
      [1, 0.55],
    ],
    SMALL: Joint[] = [
      [0, 1],
      [0.5, 0.62],
      [1, 0.95],
    ];
  const bone = (a: V3, b: V3, thick: number, tint: Tint, n = 7, small = false): void => {
    const shape = small ? SMALL : KNOB;
    tube(
      shape.map(([u]) => plus(a, minus(b, a), u)),
      shape.map(([, r]) => r * thick),
      tint,
      n,
    );
  };
  /** Four corners in space. */
  const leaf = (a: V3, b: V3, c: V3, d: V3, tint: Tint): void => {
    m.quad(
      [put(a), put(b), put(c), put(d)],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      tint,
    );
  };
  /** A flat bone: an outline, bent into space by `at`, with a rim, and a second face where one can walk round it. */
  const plate = (
    outline: readonly Point[],
    holes: readonly (readonly Point[])[],
    fine: number,
    at: (p: Point, deep: number) => V3,
    tint: Tint | ((p: Point) => Tint),
    back = true,
  ): void => {
    const { points, faces } = skin(outline, holes, fine),
      ink = typeof tint === "function" ? tint : (): Tint => tint;
    for (const deep of back ? [0, 1] : [0]) {
      const o = m.at.length / 3;
      for (const p of points) {
        const [x, y, z] = put(at(p, deep)),
          c = ink(p);
        m.at.push(x, z, -y);
        m.uv.push(...p);
        m.ink.push(...(deep ? shade(c, 0.55) : c));
      }
      for (const [a, b, c] of faces) m.index.push(o + a, o + b, o + c);
    }
    for (const ring of [outline, ...holes])
      ring.forEach((p, k) => {
        const q = ring[(k + 1) % ring.length],
          n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / fine));
        for (let j = 0; j < n; j += 1) {
          const a: Point = [mix(p[0], q[0], j / n), mix(p[1], q[1], j / n)],
            b: Point = [mix(p[0], q[0], (j + 1) / n), mix(p[1], q[1], (j + 1) / n)];
          leaf(at(a, 0), at(b, 0), at(b, 1), at(a, 1), shade(ink(a), 0.72));
        }
      });
  };
  return { tube, bone, leaf, plate };
};
type Pen = ReturnType<typeof pen>;
/** An outline with holes as triangles whose sides are no longer than `fine`, so that they can be bent. Neighbours share their corners. */
export const skin = (
  outline: readonly Point[],
  holes: readonly (readonly Point[])[],
  fine: number,
): { points: Point[]; faces: [number, number, number][] } => {
  const v = (r: readonly Point[]) => r.map(([x, y]) => new THREE.Vector2(x, y)),
    points: Point[] = [...outline, ...holes.flat()].map(([x, y]) => [x, y]),
    known = new Map<string, number>();
  let faces = THREE.ShapeUtils.triangulateShape(v(outline), holes.map(v)) as [number, number, number][];
  const half = (a: number, b: number): number | null => {
    const [p, q] = [points[a], points[b]];
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) <= fine) return null;
    const key = a < b ? `${a},${b}` : `${b},${a}`,
      had = known.get(key);
    if (had !== undefined) return had;
    points.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
    known.set(key, points.length - 1);
    return points.length - 1;
  };
  for (let more = true, turn = 0; more && turn < 7; turn += 1) {
    more = false;
    faces = faces.flatMap(([a, b, c]): [number, number, number][] => {
      const [x, y, z] = [half(a, b), half(b, c), half(c, a)],
        n = [x, y, z].filter((q) => q !== null).length;
      if (!n) return [[a, b, c]];
      more = true;
      if (x !== null && y !== null && z !== null)
        return [
          [a, x, z],
          [x, b, y],
          [z, y, c],
          [x, y, z],
        ];
      const [p, q, r, k, l] =
        x !== null && z === null
          ? [a, b, c, x, y]
          : y !== null && x === null
            ? [b, c, a, y, z]
            : [c, a, b, z as number, x];
      return l === null
        ? [
            [p, k, r],
            [k, q, r],
          ]
        : [
            [p, k, r],
            [k, q, l],
            [k, l, r],
          ];
    });
  }
  return { points, faces };
};
const oval = ([x, y, rx, ry, lean = 0]: readonly number[], n = 10): Point[] =>
  Array.from({ length: n }, (_, k): Point => {
    const a = (2 * Math.PI * k) / n,
      p = Math.cos(a) * rx,
      q = Math.sin(a) * ry,
      c = Math.cos(lean),
      s = Math.sin(lean);
    return [x + p * c - q * s, y + p * s + q * c];
  });
const level = (pairs: readonly Joint[], x: number): number => {
  let k = 1;
  while (k < pairs.length - 1 && pairs[k][0] < x) k += 1;
  const [a, b] = [pairs[k - 1], pairs[k]];
  return mix(a[1], b[1], Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))));
};

const skullUp = ({ tube, plate, leaf }: Pen, s: Skull, at: V3, way: V3, tint: Tint): void => {
  const L = s.long,
    turned = Math.atan2(way[2], way[0]),
    tip = (s.tilt * Math.PI) / 180,
    place = (x: number, z: number, l: number): V3 => {
      const a = (x * Math.cos(tip) - z * Math.sin(tip)) * L,
        u = (x * Math.sin(tip) + z * Math.cos(tip)) * L;
      return [
        at[0] + a * Math.cos(turned) - l * L * Math.sin(turned),
        at[1] + u,
        at[2] + a * Math.sin(turned) + l * L * Math.cos(turned),
      ];
    };
  const zs = s.outline.map((p) => p[1]),
    z0 = Math.min(...zs),
    z1 = Math.max(...zs),
    flat = (list: readonly Joint[]): Point[] => list.map(([x, z]): Point => [x, z]),
    half = ([x, z]: Point): number => {
      const w = level(s.wide, x),
        up = (z - z0) / (z1 - z0);
      return Math.max(0.012, w * (1 - (0.62 * Math.max(0, up - 0.35) ** 1.25) / 0.58));
    };
  const holes = s.holes.map((h) => oval(h)),
    ink = ([x, z]: Point): Tint => {
      const near = Math.min(...s.holes.map(([a, b, c, d]) => Math.hypot((x - a) / (c + 0.03), (z - b) / (d + 0.03))));
      return shade(
        tint,
        (0.78 + 0.34 * Math.min(1, Math.max(0, near - 0.9))) *
          (0.94 + 0.12 * spin(Math.round(x * 40) + Math.round(z * 40) * 7)),
      );
    };
  for (const e of [-1, 1])
    plate(
      flat(s.outline),
      holes,
      0.13,
      ([x, z], deep) => place(x, z, e * half([x, z]) * (1 - 0.16 * deep)),
      ink,
      false,
    );
  /** The roof of the skull, from one cheek to the other. */
  const top = s.outline
    .filter((_, k) => k >= 1 && k <= s.outline.findIndex(([x]) => x === Math.max(...s.outline.map((p) => p[0]))))
    .map(([x, z]): Point => [x, z]);
  for (let k = 1; k < top.length; k += 1) {
    const [p, q] = [top[k - 1], top[k]];
    for (const e of [-1, 1])
      leaf(
        place(...p, e * half(p)),
        place(...q, e * half(q)),
        place(q[0], q[1] + 0.012, 0),
        place(p[0], p[1] + 0.012, 0),
        shade(tint, 1.05),
      );
  }
  const drop = (s.open * Math.PI) / 180,
    hinge: Point = [0.03, 0.02],
    fall = ([x, z]: Point): Point => {
      const a = x - hinge[0],
        b = z - hinge[1];
      return [hinge[0] + a * Math.cos(drop) + b * Math.sin(drop), hinge[1] - a * Math.sin(drop) + b * Math.cos(drop)];
    };
  for (const e of [-1, 1])
    plate(
      flat(s.jaw),
      [],
      0.2,
      (p, deep) => place(...fall(p), e * Math.max(0.01, level(s.wide, p[0]) * 0.86 - 0.02 * deep)),
      shade(tint, 0.92),
      false,
    );
  for (const [from, to, n, tall, up, low] of s.teeth)
    for (let k = 0; k < n; k += 1)
      for (const e of [-1, 1]) {
        const x = mix(from, to, (k + 0.5) / n),
          size = tall * (0.7 + 0.5 * spin(k + n * 3)),
          w = (Math.abs(to - from) / n) * 0.34,
          z =
            up > 0
              ? level(
                  low === undefined
                    ? [
                        [from, up - 1],
                        [to, up - 1],
                      ]
                    : [
                        [from, up - 1],
                        [to, low - 1],
                      ],
                  x,
                )
              : up,
          spot = (a: number, b: number, l: number): V3 => (up > 0 ? place(a, b, l) : place(...fall([a, b]), l)),
          l = (up > 0 ? half([x, z]) : level(s.wide, x) * 0.86) * e,
          d = up > 0 ? -size : size,
          root =
            up > 0
              ? z
              : level(
                  s.jaw
                    .filter((_, j) => j > 0)
                    .map((p): Joint => p)
                    .filter((p, j, all) => !j || p[0] > all[j - 1][0]),
                  x,
                );
        tube(
          [spot(x, root, l), spot(x - 0.004, root + d * 0.55, l * 1.01), spot(x - 0.016, root + d, l * 0.98)],
          [w * L, w * L * 0.72, 0.001],
          [0.52, 0.4, 0.24],
          4,
        );
      }
  for (const { line, thick, both } of s.horns ?? [])
    for (const e of both ? [-1, 1] : [1]) {
      const c = curve(
        line.map(([x, z, l = 0]) => place(x, z, l * e)),
        3,
      );
      tube(
        c,
        c.map((_, k) => thick * L * Math.max(0.03, 1 - (k / (c.length - 1)) ** 1.4)),
        shade(tint, 1.12),
        7,
      );
    }
  if (!s.frill) return;
  const { lean, outline, hole, spikes } = s.frill,
    up = (lean * Math.PI) / 180,
    fan = ([l, v]: Point, deep: number): V3 =>
      place(0.12 - v * Math.cos(up) + l * l * -0.32 - 0.03 * deep, 0.42 + v * Math.sin(up) - l * l * 0.3, l),
    right = flat(outline),
    ring: Point[] = [
      ...right,
      ...right
        .slice(0, -1)
        .reverse()
        .map(([l, v]): Point => [-l, v]),
    ];
  plate(ring, [oval(hole, 10), oval([-hole[0], ...hole.slice(1)], 10)], 0.17, fan, ([l, v]) =>
    shade(tint, 0.8 + 0.3 * spin(Math.round(l * 20) + Math.round(v * 20) * 5)),
  );
  for (const [l, v, dl, dv, thick] of spikes)
    for (const e of [-1, 1]) {
      const at = (u: number): V3 => fan([e * (l + dl * u), v + dv * u], 0.5);
      tube(
        [at(-0.1), at(0.3), at(0.7), at(1)],
        [thick * L, thick * L * 0.82, thick * L * 0.45, 0.004],
        shade(tint, 1.1),
        6,
      );
    }
};
const footUp = (
  { bone, tube }: Pen,
  { n, long: size, spread, claw, thick, bones, turn = 0, down = 0 }: Foot,
  [a, u, l]: V3,
  tint: Tint,
  e: number,
): void => {
  for (let k = 0; k < n; k += 1) {
    const way = ((turn * e + (n > 1 ? (k / (n - 1) - 0.5) * spread : 0)) * Math.PI) / 180,
      mid = 1 - (0.28 * Math.abs(k - (n - 1) / 2)) / Math.max(1, (n - 1) / 2),
      at = (s: number, z: number): V3 => [a + Math.cos(way) * s, z, l + Math.sin(way) * s],
      reach = size * mid;
    let s = 0;
    for (let j = 0; j < bones; j += 1) {
      const next = s + (reach * 0.62 ** j * (1 - 0.62)) / (1 - 0.62 ** bones);
      bone(
        at(s, u - (down * s) / size),
        at(next - 0.01, u - (down * next) / size),
        thick * (1 - 0.12 * j),
        shade(tint, 0.94 + 0.12 * spin(k * 5 + j)),
        4,
        true,
      );
      s = next;
    }
    if (claw)
      tube(
        [at(s, u - down), at(s + claw * 0.55, u - down + claw * 0.12), at(s + claw, u - down - claw * 0.45)],
        [thick * 0.95, thick * 0.7, 0.002],
        shade(tint, 0.7),
        4,
      );
  }
};
/** Draws a skeleton. `put` says where a place on the animal is in the hall. */
export const skeleton = (m: Mason, animal: Animal, put: (p: V3) => Spot): void => {
  const p = pen(m, put),
    { tube, bone, leaf } = p,
    tint = animal.tone as Tint,
    all = curve(animal.spine);
  let from = 0,
    seed = 0;
  for (const run of animal.runs) {
    const marks = evenly(all.slice(from * 12, run.to * 12 + 1), run.n);
    from = run.to;
    for (let k = 0; k < run.n; k += 1) {
      seed += 1;
      const u = (k + 0.5) / run.n,
        a = marks[k],
        b = marks[k + 1],
        t = unit(minus(b, a)),
        step = long(minus(b, a)),
        side = unit(cross(t, [0, 1, 0])),
        up = cross(side, t),
        r = of(run.thick, u),
        mid = plus(a, minus(b, a), 0.5),
        c = shade(tint, 0.86 + 0.24 * spin(seed)),
        at = (x: number, y: number, z: number): V3 => plus(plus(plus(mid, t, x), up, y), side, z);
      tube([plus(a, t, step * 0.06), mid, plus(b, t, -step * 0.06)], [r, r * 0.74, r], c, 6);
      const blade = (
        y0: number,
        y1: number,
        w0: number,
        w1: number,
        lean: number,
        thick: number,
        one: boolean,
      ): void => {
        if (one) {
          leaf(at(-w0, y0, 0), at(w0, y0, 0), at(w1 - lean, y1, 0), at(-w1 - lean, y1, 0), c);
          return;
        }
        for (const e of [-1, 1])
          leaf(
            at(-w0, y0, e * thick),
            at(w0, y0, e * thick),
            at(w1 - lean, y1, e * thick * 0.7),
            at(-w1 - lean, y1, e * thick * 0.7),
            shade(c, e > 0 ? 1.04 : 0.96),
          );
        leaf(
          at(-w0, y0, -thick),
          at(-w0, y0, thick),
          at(-w1 - lean, y1, thick * 0.7),
          at(-w1 - lean, y1, -thick * 0.7),
          shade(c, 0.8),
        );
        leaf(
          at(w0, y0, -thick),
          at(w0, y0, thick),
          at(w1 - lean, y1, thick * 0.7),
          at(w1 - lean, y1, -thick * 0.7),
          shade(c, 0.85),
        );
      };
      const tall = of(run.spines, u),
        low = run.under ? of(run.under, u) : 0;
      const slim = r < 0.055;
      if (tall > 0.015) blade(r * 0.7, r + tall, step * 0.24, step * 0.31, step * 0.25, r * 0.17, slim);
      if (low > 0.03) blade(-r * 0.8, -r - low, step * 0.13, step * 0.17, step * 0.45, r * 0.16, slim);
      if (r > 0.018)
        for (const e of [-1, 1])
          leaf(
            at(step * 0.18, r * 0.75, e * r * 0.5),
            at(-step * 0.18, r * 0.75, e * r * 0.5),
            at(-step * 0.3, r * 1.15, e * r * 2.1),
            at(-step * 0.06, r * 1.15, e * r * 2.1),
            shade(c, 0.9),
          );
      if (run.ribs) {
        const { long: size, wide, slant } = run.ribs,
          deep = of(size, Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.14))),
          w = of(wide, Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.2)));
        if (deep > 0.05)
          for (const e of [-1, 1]) {
            const line = Array.from({ length: 7 }, (_, j): V3 => {
              const q = j / 6,
                f = ((18 + 138 * q) * Math.PI) / 180;
              return at(
                -slant * deep * q * q,
                r * 0.7 - (deep * (1 - Math.cos(f))) / 2 + deep * 0.024,
                e * (w * Math.sin(f) + r * 0.4 * (1 - q)),
              );
            });
            tube(
              line,
              line.map((_, j) => Math.max(0.006, r * (j ? 0.27 : 0.4) * (1 - (0.4 * j) / 6))),
              shade(c, 1.02),
              4,
            );
          }
      }
    }
  }
  for (const { joints, thick, foot, both, twin } of animal.limbs)
    for (const e of both ? [-1, 1] : [1]) {
      const line = joints.map((j): V3 => [j[0], j[1], (j[2] ?? 0) * e]);
      for (let k = 1; k < line.length; k += 1) {
        const c = shade(tint, 0.95 + 0.14 * spin((seed += 1)));
        bone(line[k - 1], line[k], thick[k - 1], c);
        if (twin?.joint.includes(k)) {
          const off = v3(twin.off),
            o: V3 = [off[0], off[1], off[2] * e];
          bone(plus(line[k - 1], o), plus(line[k], o, 0.7), twin.thick, shade(c, 0.92), 5);
        }
      }
      if (foot) footUp(p, foot, line[line.length - 1], tint, e);
    }
  for (const s of animal.slabs) {
    const list = s.points.map(([a, u]): Point => [a, u]),
      size = Math.max(...list.map((q) => q[0])) - Math.min(...list.map((q) => q[0]));
    for (const e of [-1, 1])
      p.plate(list, [], size / 3, ([a, u], deep) => [a, u, e * (s.left - s.thick * deep)], shade(tint, 1.04));
  }
  const last = all[all.length - 1],
    back = all[all.length - 5];
  skullUp(p, animal.skull, last, unit(minus(last, back)), tint);
  if (animal.shell) shellUp(p, animal, tint);
};
/** The open shell of a sea turtle: flat ribs that end in a rim. */
const shellUp = ({ tube, plate }: Pen, { shell, spine }: Animal, tint: Tint): void => {
  if (!shell) return;
  const {
      half: [far, wide],
      ribs,
    } = shell,
    [mid, , up] = [(v3(spine[1])[0] + v3(spine[spine.length - 3])[0]) / 2, 0, v3(spine[1])[1]],
    at = (w: number, k: number): V3 => [mid + Math.cos(w) * far * k, up - 0.42 * k * k, Math.sin(w) * wide * k],
    rim = Array.from({ length: 41 }, (_, k) => at((2 * Math.PI * k) / 40, 1));
  tube(
    rim,
    rim.map((_, k) => 0.075 + 0.02 * Math.sin((k * Math.PI) / 2)),
    tint,
    5,
    0.7,
  );
  for (const e of [-1, 1])
    for (let k = 0; k < ribs; k += 1) {
      const w = (e * (32 + (116 * k) / (ribs - 1)) * Math.PI) / 180,
        x = Math.cos(w) * far,
        line = [0, 0.25, 0.5, 0.75, 1].map(
          (u): V3 => [mid + x * mix(0.72, 1, u), up - 0.42 * u * u + 0.05, Math.sin(w) * wide * u],
        );
      tube(line, [0.05, 0.13, 0.11, 0.06, 0.05], shade(tint, 0.9 + 0.2 * spin(k)), 5, 0.3);
    }
  for (const e of [-1, 1])
    plate(
      [
        [-0.75, 0.05],
        [-0.5, 0.62],
        [-0.2, 0.5],
        [-0.28, 0.85],
        [0.05, 0.62],
        [0.3, 0.86],
        [0.28, 0.5],
        [0.62, 0.62],
        [0.72, 0.05],
      ].map(([a, l]): Point => [a, l]),
      [],
      0.4,
      ([a, l], deep) => [mid + a, up - 0.72 + 0.03 * deep, e * l],
      shade(tint, 0.85),
    );
};
/** A steel rod from the floor to each place that is held. */
const heldUp = ({ kit, spot, z }: Tools, posts: readonly Joint[], foot: number): void => {
  for (const [a, u, l = 0] of posts)
    kit.metal.turned(
      spot(l, a),
      z + foot,
      [
        [0.12, 0],
        [0.12, 0.02],
        [0.028, 0.03],
        [0.028, u - foot],
      ],
      [0.12, 0.12, 0.12],
      6,
    );
};
const FOOT = 0.24;
/** The skeletons of the museum. One that stands has a low stage of its own, one that swims hangs from the ceiling, and one lies in its rock on the wall. */
export const BONES: Record<string, (k: Tools) => void> = Object.fromEntries(
  Object.entries(ANIMALS).map(([id, animal]) => [
    `bones_${id}`,
    (k: Tools): void => {
      const { kit, spot, z, t } = k,
        mode = (table.modes as Record<string, string>)[id];
      if (mode === "rock") {
        const wide = t.wide / 2,
          high = t.size[1] ?? 3,
          wave = (s: number): number => 0.09 * Math.sin(s * 3.1) + 0.06 * Math.sin(s * 7.7 + 1);
        const n = 40,
          edge = (s: number, up: number): Spot => [
            ...spot(s, 0.02 + 0.1 * Math.abs(Math.sin(s * 2.3 + up * 1.7)) * 0.5),
            z + up,
          ];
        kit.paint.sheet(
          [0, 0.03, 0.35, 0.65, 0.97, 1].map((v, j) =>
            Array.from({ length: n + 1 }, (_, q): Spot => {
              const s = ((q / n) * 2 - 1) * wide;
              return j === 0 || j === 5
                ? [...spot(s, -0.12), z + high * v + wave(s)]
                : edge(s, high * v + (j === 1 || j === 4 ? wave(s + v * 3) : 0));
            }),
          ),
          (j, q) => shade([0.3, 0.235, 0.15], 0.84 + 0.3 * spin(q * 7 + j * 31)),
        );
        skeleton(kit.paint, animal, ([a, u, l]) => [...spot(-a, 0.09 + l * 0.22), z + u]);
        return;
      }
      skeleton(kit.paint, animal, ([a, u, l]) => [...spot(l, a), z + u + (mode === "stand" ? FOOT : 0)]);
      if (mode === "stand") {
        heldUp(
          k,
          animal.posts.map(([a, u, l]) => [a, u + FOOT, l ?? 0]),
          FOOT,
        );
        return;
      }
      const over = (t.size[1] ?? 5) - t.up;
      for (const [a, u, l = 0] of animal.posts)
        for (const e of [-0.004, 0.004]) {
          const [x, y] = spot(l, a);
          kit.metal.quad(
            [
              [x - e, y - 0.004, z + u],
              [x + e, y + 0.004, z + u],
              [x + e, y + 0.004, z + over],
              [x - e, y - 0.004, z + over],
            ],
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
            ],
            [0.3, 0.3, 0.3],
          );
        }
    },
  ]),
);
