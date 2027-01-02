import type { pen } from "./classical-parts.ts";

type Point = number[];
export type Skin = [number, string, number[], number?];
interface Hole {
  u0: number;
  u1: number;
  z0: number;
  z1: number;
  rise?: number;
  look?: string | number;
  tone?: number[];
  grid?: number[];
  bar?: number;
  deep?: number;
  sash?: number[];
}
interface Wall {
  a: Point;
  b: Point;
  long: number;
  way: Point;
  n: Point;
}
interface Opening {
  from?: number;
  to: number;
  skins: Skin[];
  holes?: Hole[];
  deep?: number;
}
interface ArchSpec {
  u0: number;
  u1: number;
  z1: number;
  rise?: number;
}
interface HoodOptions {
  wide: number;
  out: number;
  look: string | number;
  tone?: number[];
  base?: number;
}
const place = (w: Wall) => (u: number, e: number, z: number) => [
  w.a[0] + w.way[0] * u + w.n[0] * e,
  w.a[1] + w.way[1] * u + w.n[1] * e,
  z,
];
export const arch = ({ u0, u1, z1, rise = 0 }: ArchSpec, grow = 0, steps = 10): Point[] => {
  const mid = (u0 + u1) / 2,
    half = (u1 - u0) / 2 + grow;
  return Array.from({ length: steps + 1 }, (_, k) => {
    const t = Math.PI * (1 - k / steps);
    return [mid + Math.cos(t) * half, z1 - rise + Math.sin(t) * (rise + (rise ? grow : 0))];
  });
};
export const pierced = (
  d: ReturnType<typeof pen>,
  w: Wall,
  { from = -4, to, skins, holes = [], deep = 0.28 }: Opening,
  detail: boolean,
) => {
  const at = place(w),
    skin = (z: number) => skins.find(([top]) => z < top) ?? skins[skins.length - 1],
    cut = detail ? holes : [];
  const levels = [...new Set([from, to, ...skins.map(([z]) => z), ...cut.flatMap((h) => [h.z0, h.z1])])]
    .filter((z) => z >= from && z <= to)
    .sort((a, b) => a - b);
  for (let k = 1; k < levels.length; k += 1) {
    const [z0, z1] = [levels[k - 1], levels[k]],
      mid = (z0 + z1) / 2,
      [, look, tone, out = 0] = skin(mid);
    let u = 0;
    for (const h of cut.filter((q) => q.z0 < mid && q.z1 > mid).sort((a, b) => a.u0 - b.u0)) {
      if (h.u0 - u > 0.01) d.plate(w, u, h.u0, z0, z1, out, look, tone);
      u = Math.max(u, h.u1);
    }
    if (w.long - u > 0.01) d.plate(w, u, w.long, z0, z1, out, look, tone);
  }
  for (const h of holes) {
    const { u0, u1, z0, z1, rise = 0, look = "pane:1", tone, grid = [1, 1], bar = 0.05 } = h,
      [, wall, stone, out = 0] = skin((z0 + z1) / 2),
      foot = z1 - rise,
      back = detail ? out - (h.deep ?? deep) : out + 0.04,
      wide = u1 - u0,
      tall = z1 - z0;
    const head = rise
        ? arch(h, 0, detail ? 10 : 6)
        : [
            [u0, z1],
            [u1, z1],
          ],
      line = [[u0, z0], [u1, z0], ...[...head].reverse()];
    d.face(
      line.map(([u, z]) => at(u, back, z)),
      w.n,
      look,
      tone,
      line.map(([u, z]) => [u - u0, z - z0, wide, tall]),
    );
    if (!detail) continue;
    const coat = (list: Point[]) => list.map(([u, z]) => [u, z, w.long, 1]);
    const corners: [Point, Point[]][] = [
      [[u0, z1], head.slice(0, 6)],
      [[u1, z1], head.slice(5)],
    ];
    if (rise)
      for (const [corner, part] of corners) {
        const p = [corner, ...part];
        d.face(
          p.map(([u, z]) => at(u, out, z)),
          w.n,
          wall,
          stone,
          coat(p),
        );
      }
    for (const [u, e] of [
      [u0, 1],
      [u1, -1],
    ])
      d.face(
        [at(u, back, z0), at(u, out, z0), at(u, out, foot), at(u, back, foot)],
        [w.way[0] * e, w.way[1] * e],
        wall,
        stone,
        [
          [0, z0, 0.3, 1],
          [0.3, z0, 0.3, 1],
          [0.3, foot, 0.3, 1],
          [0, foot, 0.3, 1],
        ],
      );
    d.face([at(u0, back, z0), at(u1, back, z0), at(u1, out, z0), at(u0, out, z0)], [0, 0, 1], wall, stone);
    for (let k = 1; k < head.length; k += 1) {
      const [[a, p], [b, q]] = [head[k - 1], head[k]],
        x = p - q || 0,
        l = Math.hypot(b - a, q - p);
      d.face(
        [at(a, back, p), at(b, back, q), at(b, out, q), at(a, out, p)],
        [(-w.way[0] * x) / l, (-w.way[1] * x) / l, (a - b) / l],
        wall,
        stone,
      );
    }
    for (let k = 1; k < grid[0]; k += 1) {
      const u = u0 + (wide * k) / grid[0];
      d.plate(w, u - bar / 2, u + bar / 2, z0, rise ? foot + rise * 0.9 : z1, back + 0.03, "plaster", h.sash ?? tone);
    }
    for (let k = 1; k < grid[1]; k += 1) {
      const z = z0 + ((foot - z0) * k) / grid[1];
      d.plate(w, u0, u1, z - bar / 2, z + bar / 2, back + 0.03, "plaster", h.sash ?? tone);
    }
    if (rise && grid[1] > 0)
      d.plate(w, u0, u1, foot - bar / 2, foot + bar / 2, back + 0.035, "plaster", h.sash ?? tone);
  }
};
export const hood = (
  d: ReturnType<typeof pen>,
  w: Wall,
  hole: ArchSpec,
  { wide, out, look, tone, base = 0 }: HoodOptions,
  detail: boolean,
) => {
  const at = place(w),
    inner = arch(hole, 0.02, detail ? 10 : 6),
    outer = arch(hole, wide, detail ? 10 : 6);
  for (let k = 1; k < inner.length; k += 1) {
    const p = [inner[k - 1], inner[k], outer[k], outer[k - 1]];
    d.face(
      p.map(([u, z]) => at(u, base + out, z)),
      w.n,
      look,
      tone,
      p.map(([u, z]) => [u, z, w.long, 1]),
    );
    if (detail) {
      const [a, b] = [outer[k - 1], outer[k]],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        m = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      d.face(
        [at(a[0], base, a[1]), at(b[0], base, b[1]), at(b[0], base + out, b[1]), at(a[0], base + out, a[1])],
        [w.way[0] * m[0], w.way[1] * m[0], m[1]],
        look,
        tone,
      );
    }
  }
};
export const spot = place;
