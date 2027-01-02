import { ShapeUtils, Vector2 } from "three";
import type { pen } from "./classical-parts.ts";

type Draw = ReturnType<typeof pen>;
type Point = number[];
type Spot = [number, number];
interface Side {
  a: Point;
  b: Point;
  long: number;
  way: Point;
  n: Point;
}
interface Arch {
  mid: number;
  half: number;
  from: number;
  spring: number;
  rise: number;
}
interface Opening extends Arch {
  look?: string | number;
  tone?: number[];
  rim?: number;
}
interface StoreyOptions {
  look: string | number;
  tone?: number[];
  trim: number[];
  red: number[];
  sash: number[];
  deep?: number;
}

const flat = (p: Spot) => new Vector2(...p);
export const spot = (w: Side, u: number, z: number, d: number) => [
  w.a[0] + w.way[0] * u + w.n[0] * d,
  w.a[1] + w.way[1] * u + w.n[1] * d,
  z,
];
export const pointed = ({ mid, half, from, spring, rise }: Arch, steps = 4): Spot[] => {
  const c = (rise * rise - half * half) / (2 * half),
    r = half + c,
    top = Math.atan2(rise, c),
    arc = Array.from({ length: steps + 1 }, (_, k): Spot => {
      const t = (top * k) / steps;
      return [r * Math.cos(t) - c, spring + r * Math.sin(t)];
    });
  return [
    [mid - half, from],
    [mid + half, from],
    ...arc.map(([u, z]): Spot => [mid + u, z]),
    ...arc
      .slice(0, -1)
      .reverse()
      .map(([u, z]): Spot => [mid - u, z]),
  ];
};
export const panel = (
  draw: Draw,
  w: Side,
  ring: Spot[],
  holes: Spot[][],
  d: number,
  look: string | number,
  tone?: number[],
  told: (p: Spot) => Point = ([u, z]) => [u, z, w.long, 1],
) => {
  const all = [ring, ...holes].flat();
  for (const t of ShapeUtils.triangulateShape(
    ring.map(flat),
    holes.map((h) => h.map(flat)),
  ))
    draw.face(
      t.map((k) => spot(w, ...all[k], d)),
      w.n,
      look,
      tone,
      t.map((k) => told(all[k])),
    );
};
export const reveal = (
  draw: Draw,
  w: Side,
  hole: Spot[],
  d: number,
  deep: number,
  look: string | number,
  tone?: number[],
  on: (k: number) => boolean = () => true,
) =>
  hole.forEach(([u, z], k) => {
    const [p, q] = hole[(k + 1) % hole.length],
      l = Math.hypot(p - u, q - z);
    if (!on(k) || l < 1e-6) return;
    draw.face(
      [spot(w, u, z, d), spot(w, p, q, d), spot(w, p, q, d - deep), spot(w, u, z, d - deep)],
      [(-w.way[0] * (q - z)) / l, (-w.way[1] * (q - z)) / l, (p - u) / l],
      look,
      tone,
      [
        [0, z, deep, 1],
        [l, z, deep, 1],
        [l, z + deep, deep, 1],
        [0, z + deep, deep, 1],
      ],
    );
  });
export const hood = (
  draw: Draw,
  w: Side,
  o: Arch,
  thick: number,
  d: number,
  look: string | number,
  tone: number[] | undefined,
  steps: number,
  drop = 0.3,
) => {
  const from = o.spring - drop,
    [a, b] = [o, { ...o, half: o.half + thick, rise: o.rise + thick * 1.3 }].map((q) =>
      pointed({ ...q, from }, steps).slice(1),
    );
  a.push([o.mid - o.half, from]);
  b.push([o.mid - o.half - thick, from]);
  for (let k = 0; k + 1 < a.length; k += 1) {
    if (Math.hypot(b[k + 1][0] - b[k][0], b[k + 1][1] - b[k][1]) < 1e-6) continue;
    draw.face(
      [a[k], b[k], b[k + 1], a[k + 1]].map(([u, z]) => spot(w, u, z, d)),
      w.n,
      look,
      tone,
      [
        [0, 0, 1, 0],
        [thick, 0, 1, 0],
        [thick, 0.5, 1, 0],
        [0, 0.5, 1, 0],
      ],
    );
    const [[u, z], [p, q]] = [b[k], b[k + 1]],
      l = Math.hypot(p - u, q - z);
    if (thick > 0.23 && steps > 1)
      draw.face(
        [spot(w, u, z, 0), spot(w, p, q, 0), spot(w, p, q, d), spot(w, u, z, d)],
        [(w.way[0] * (q - z)) / l, (w.way[1] * (q - z)) / l, (u - p) / l],
        look,
        tone,
        [
          [0, 0, 1, 0],
          [l, 0, 1, 0],
          [l, d, 1, 0],
          [0, d, 1, 0],
        ],
      );
  }
};
export const pane = (draw: Draw, w: Side, ring: Spot[], d: number, look: string | number, tone?: number[]) => {
  const u0 = Math.min(...ring.map((p) => p[0])),
    z0 = Math.min(...ring.map((p) => p[1])),
    wide = Math.max(...ring.map((p) => p[0])) - u0,
    high = Math.max(...ring.map((p) => p[1])) - z0;
  panel(draw, w, ring, [], d, look, tone, ([u, z]) => [u - u0, z - z0, wide, high]);
};
export const storey = (
  draw: Draw,
  w: Side,
  [u0, u1, z0, z1]: number[],
  openings: Opening[],
  { look, tone, trim, red, sash, deep = 0.38 }: StoreyOptions,
  detail: boolean,
) => {
  if (!detail) {
    draw.plate(w, u0, u1, z0, z1, 0, look, tone);
    for (const o of openings) {
      pane(draw, w, pointed(o, 1), 0.03, o.look ?? "pane:1", o.tone ?? sash);
      if (o.rim !== 0 && o.half > 0.3) hood(draw, w, o, o.rim ?? 0.24, 0.04, "plaster", red, 1, 0);
    }
    return;
  }
  const fine = ({ half }: Arch) => (half > 1 ? 6 : half > 0.6 ? 3 : 2),
    holes = openings.map((o) => pointed(o, fine(o)));
  panel(
    draw,
    w,
    [
      [u0, z0],
      [u1, z0],
      [u1, z1],
      [u0, z1],
    ],
    holes,
    0,
    look,
    tone,
  );
  openings.forEach((o, k) => {
    reveal(draw, w, holes[k], 0, deep, "masonry:3", trim);
    pane(draw, w, holes[k], -deep, o.look ?? "pane:1", o.tone ?? sash);
    if (o.rim !== 0) hood(draw, w, o, o.rim ?? 0.24, 0.06, "masonry:3", red, fine(o));
    draw.block(w, o.mid - o.half - 0.12, o.mid + o.half + 0.12, o.from - 0.18, o.from, -0.05, 0.1, "masonry:3", trim, {
      sides: o.half > 0.6,
      top: true,
    });
  });
};
