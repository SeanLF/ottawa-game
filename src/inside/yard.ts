import type { Blueprint } from "./blueprint.ts";
import type { Kit } from "./fittings.ts";
import { type Plane, planeOf, pointed } from "./gothic.ts";
import type { Point, Segment } from "./plan.ts";
import type { Spot, Tint } from "./shell.ts";

export type Yard = NonNullable<Blueprint["yard"]>;
type Side = Yard["windows"][number]["side"];
/** One wall of the yard: metres along it, metres out from it into the yard, and where a place on the plan lies along it. */
interface Face extends Plane {
  at: (x: number) => number;
}
const GREY = (v: number): Tint => [v, v, v],
  STEEL: Tint = [0.2, 0.195, 0.205],
  FRAME: Tint = [0.12, 0.018, 0.02],
  DARK: Tint = [0.028, 0.032, 0.04],
  WARM: Tint = [0.82, 0.6, 0.34],
  IRON: Tint = [0.05, 0.05, 0.055];
const PANES: Tint[] = [
    [0.72, 0.8, 0.56],
    [0.84, 0.89, 0.72],
    [0.78, 0.85, 0.66],
    [0.9, 0.93, 0.84],
  ],
  CLEAR: Tint = [0.96, 1, 1];
const EVERY = 3,
  CELL = 5,
  RAIL = 0.9,
  SPLIT = 0.55;

const facesOf = ({ box: [x0, y0, x1, y1] }: Pick<Yard, "box">): Record<Side, Face> => {
  const face = (line: Segment, at: (v: number) => number): Face => ({ ...planeOf(line), at });
  return {
    front: face([x1, y0, x0, y0], (x) => x1 - x),
    back: face([x0, y1, x1, y1], (x) => x - x0),
    left: face([x0, y0, x0, y1], (y) => y - y0),
    right: face([x1, y1, x1, y0], (y) => y1 - y),
  };
};
const round = (at: number, up: number, r: number, n = 20): Point[] =>
  Array.from({ length: n }, (_, k) => [
    at + r * Math.cos((2 * Math.PI * k) / n),
    up + r * Math.sin((2 * Math.PI * k) / n),
  ]);
/** The height of the glass over a place of the yard: a low cushion on its rim. */
const glassOver = (
  { box: [x0, y0, x1, y1], back, rim, crown }: Pick<Yard, "box" | "back" | "rim" | "crown">,
  x: number,
  y: number,
): number => {
  const u = (2 * x - x0 - x1) / (x1 - x0 + 2 * back),
    v = (2 * y - y0 - y1) / (y1 - y0 + 2 * back);
  return rim + (crown - rim) * (1 - u * u) * (1 - v * v);
};

/** Dressed stone round an opening that stands out from the wall. */
const surround = (
  kit: Kit,
  f: Face,
  inner: readonly Point[],
  outer: readonly Point[],
  out: number,
  from: number,
): void => {
  kit.trim.face(f.line, 0, outer, [inner], GREY(1), out);
  for (const ring of [inner, outer])
    ring.forEach((p, k) => {
      const q = ring[(k + 1) % ring.length],
        at = ([s, h]: Point, o: number): Spot => {
          const [x, y] = f.spot(s, o);
          return [x, y, h];
        };
      kit.trim.quad(
        [at(p, from), at(q, from), at(q, out), at(p, out)],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        GREY(0.8),
      );
    });
};
const window = (
  kit: Kit,
  f: Face,
  at: number,
  sill: number,
  half: number,
  straight: number,
  lit: boolean,
  out = 0,
): void => {
  const pane = pointed(at, half, sill, straight),
    bar = (s0: number, s1: number, low: number, top: number): void => {
      const [ax, ay] = f.spot(s0, out + 0.05),
        [bx, by] = f.spot(s1, out + 0.05);
      kit.paint.box([ax, ay, bx, by], low, top, 0.05, FRAME);
    };
  kit[lit ? "glow" : "paint"].face(f.line, 0, pane, [], lit ? WARM : DARK, out + 0.02);
  bar(at - half, at + half, sill, sill + 0.1);
  bar(at - half, at + half, sill + straight * 0.55, sill + straight * 0.55 + 0.09);
  bar(at - half, at + half, sill + straight, sill + straight + 0.09);
  bar(at - 0.04, at + 0.04, sill, sill + straight + half * 1.5);
  surround(kit, f, pane, pointed(at, half + 0.32, sill - 0.24, straight + 0.24), out + 0.13, out);
};
const walls = (kit: Kit, y: Yard): void => {
  const faces = facesOf(y);
  for (const f of Object.values(faces)) {
    kit.stone.face(
      f.line,
      0,
      [
        [0, y.foot],
        [f.long, y.foot],
        [f.long, y.eaves],
        [0, y.eaves],
      ],
      [],
      GREY(1),
    );
    const [a, b] = [f.spot(0, 0.12), f.spot(f.long, 0.12)],
      up = [f.spot(-y.back, -y.back), f.spot(f.long + y.back, -y.back)],
      slope = Math.hypot(y.back, y.ridge - y.eaves);
    kit.trim.box([...a, ...b], y.eaves - 0.3, y.eaves + 0.05, 0.3, GREY(0.92));
    kit.vault.quad(
      [
        [...f.spot(0, 0.2), y.eaves],
        [...f.spot(f.long, 0.2), y.eaves],
        [...up[1], y.ridge],
        [...up[0], y.ridge],
      ],
      [
        [0, 0],
        [f.long, 0],
        [f.long + y.back, slope],
        [-y.back, slope],
      ],
      GREY(1),
    );
    const [c, d] = up,
      long = Math.hypot(d[0] - c[0], d[1] - c[1]),
      n = Math.round(long / RAIL);
    for (let k = 0; k <= n; k += 1) {
      const x = c[0] + ((d[0] - c[0]) * k) / n,
        q = c[1] + ((d[1] - c[1]) * k) / n;
      kit.paint.block([x, q], 0, [-0.03, 0.03], [-0.03, 0.03], [y.ridge, y.ridge + (k % 2 ? 0.55 : 0.8)], IRON);
    }
    kit.paint.box([...c, ...d], y.ridge + 0.3, y.ridge + 0.35, 0.05, IRON);
    kit.glass.quad(
      [
        [...c, y.ridge],
        [...d, y.ridge],
        [...d, y.rim],
        [...c, y.rim],
      ],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      GREY(0.95),
    );
  }
  y.windows.forEach((w, k) => {
    const f = faces[w.side];
    window(kit, f, f.at(w.at), w.sill, w.half, w.straight, k % EVERY === 1);
  });
  for (const { side, at } of y.dormers) {
    const f = faces[side],
      s = f.at(at),
      half = 2.3,
      low = y.eaves + 0.9,
      top = low + 2.2,
      out = -0.35,
      behind = (z: number): number => (-y.back * (z - y.eaves)) / (y.ridge - y.eaves),
      p = (a: number, o: number, z: number): Spot => [...f.spot(a, o), z],
      ridge = top + 0.75;
    kit.vault.quad(
      [p(s - half, out, low - 0.4), p(s + half, out, low - 0.4), p(s + half, out, top), p(s - half, out, top)],
      [
        [0, 0],
        [2 * half, 0],
        [2 * half, 2.6],
        [0, 2.6],
      ],
      GREY(0.86),
    );
    kit.vault.quad(
      [
        p(s - half - 0.2, out + 0.25, top),
        p(s + half + 0.2, out + 0.25, top),
        p(s + half + 0.2, behind(ridge), ridge),
        p(s - half - 0.2, behind(ridge), ridge),
      ],
      [
        [0, 0],
        [2 * half, 0],
        [2 * half, 2],
        [0, 2],
      ],
      GREY(1.12),
    );
    for (const e of [-1, 1])
      kit.vault.quad(
        [
          p(s + e * half, out, low - 0.4),
          p(s + e * half, behind(low), low),
          p(s + e * half, behind(ridge), ridge),
          p(s + e * half, out, top),
        ],
        [
          [0, 0],
          [1, 0],
          [2, 2],
          [0, 2],
        ],
        GREY(0.78),
      );
    for (const q of [-1.35, 0, 1.35]) {
      const [ax, ay] = f.spot(s + q - 0.5, out + 0.03),
        [bx, by] = f.spot(s + q + 0.5, out + 0.03);
      kit.paint.box([ax, ay, bx, by], low + 0.15, top - 0.2, 0.06, FRAME);
      for (const [a, b] of [
        [low + 0.24, low + 0.98],
        [low + 1.07, top - 0.29],
      ]) {
        const [cx, cy] = f.spot(s + q - 0.41, out + 0.05),
          [dx, dy] = f.spot(s + q + 0.41, out + 0.05);
        kit[q ? "paint" : "glow"].box([cx, cy, dx, dy], a, b, 0.05, q ? DARK : WARM);
      }
    }
  }
  for (const { side, at } of y.gables) {
    const f = faces[side],
      s = f.at(at),
      half = 3.7,
      top = y.eaves + 2.1,
      out = 0.4,
      p = (a: number, o: number, z: number): Spot => [...f.spot(a, o), z],
      inner = [f.spot(s - half, out / 2), f.spot(s + half, out / 2)],
      end = y.ridge + 0.2;
    kit.stone.face(
      f.line,
      0,
      [
        [s - half, y.foot],
        [s + half, y.foot],
        [s + half, top],
        [s - half, top],
      ],
      [],
      GREY(1.03),
      out,
    );
    for (const e of [-1, 1])
      kit.stone.quad(
        [
          p(s + e * half, -y.back, y.foot),
          p(s + e * half, out, y.foot),
          p(s + e * half, out, top),
          p(s + e * half, -y.back, top),
        ],
        [
          [0, y.foot],
          [y.back, y.foot],
          [y.back, top],
          [0, top],
        ],
        GREY(0.9),
      );
    kit.trim.box([...inner[0], ...inner[1]], top, top + 0.28, out + 0.35, GREY(0.95));
    kit.vault.quad(
      [
        p(s - half, out, top + 0.28),
        p(s + half, out, top + 0.28),
        p(s + half * 0.72, -1.7, end),
        p(s - half * 0.72, -1.7, end),
      ],
      [
        [0, 0],
        [2 * half, 0],
        [1.7 * half, 5],
        [0.3 * half, 5],
      ],
      GREY(1.05),
    );
    for (const e of [-1, 1])
      kit.vault.quad(
        [
          p(s + e * half, out, top + 0.28),
          p(s + e * half, -y.back, top + 0.28),
          p(s + e * half * 0.72, -y.back, end),
          p(s + e * half * 0.72, -1.7, end),
        ],
        [
          [0, 0],
          [3, 0],
          [3, 5],
          [1.7, 5],
        ],
        GREY(0.85),
      );
    const eye = y.eaves - 0.55,
      r = 0.95;
    kit.glow.face(f.line, 0, round(s, eye, r), [], WARM, out + 0.02);
    surround(kit, f, round(s, eye, r), round(s, eye, r + 0.5), out + 0.16, out);
    for (let k = 0; k < 6; k += 1) {
      const a = (Math.PI * k) / 3 + Math.PI / 6,
        [c, d] = [Math.cos(a), Math.sin(a)];
      kit.trim.face(
        f.line,
        0,
        round(s + c * r * 0.62, eye + d * r * 0.62, r * 0.36, 12),
        [round(s + c * r * 0.62, eye + d * r * 0.62, r * 0.28, 12)],
        GREY(0.9),
        out + 0.07,
      );
    }
    for (const e of [-1, 1]) window(kit, f, s + e * 0.85, y.eaves - 5, 0.5, 1.5, false, out);
  }
};
const roof = (kit: Kit, y: Yard): void => {
  const [x0, y0, x1, y1] = y.box,
    a = x0 - y.back,
    b = y0 - y.back,
    nx = 2 * Math.round((x1 - x0 + 2 * y.back) / CELL / 2),
    ny = 2 * Math.round((y1 - y0 + 2 * y.back) / CELL / 2),
    at = (i: number, j: number): Spot => {
      const x = a + ((x1 - x0 + 2 * y.back) * i) / nx,
        q = b + ((y1 - y0 + 2 * y.back) * j) / ny;
      return [x, q, glassOver(y, x, q)];
    },
    low = ([x, q, z]: Spot, by: number): Spot => [x, q, z - by];
  for (let i = 0; i < nx; i += 1)
    for (let j = 0; j < ny; j += 1) {
      const mid = Math.abs(i + 0.5 - nx / 2) + Math.abs(j + 0.5 - ny / 2) < 2.5,
        lean = i < nx / 2 === j < ny / 2;
      for (let k = 0; k < 4; k += 1) {
        const p = i + (k % 2) / 2,
          q = j + (k >> 1) / 2;
        kit.glass.quad(
          [at(p, q), at(p + 0.5, q), at(p + 0.5, q + 0.5), at(p, q + 0.5)],
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ],
          mid ? CLEAR : PANES[(i * 7 + j * 5 + k * 3) % PANES.length],
        );
      }
      kit.paint.beam(
        low(lean ? at(i, j + 1) : at(i, j), 0.12),
        low(lean ? at(i + 1, j) : at(i + 1, j + 1), 0.12),
        0.13,
        STEEL,
      );
    }
  for (let i = 0; i <= nx; i += 1)
    for (let j = 0; j < ny; j += 1)
      kit.paint.beam(low(at(i, j), 0.1), low(at(i, j + 1), 0.1), i % 2 ? 0.1 : 0.2, STEEL);
  for (let j = 0; j <= ny; j += 1)
    for (let i = 0; i < nx; i += 1)
      kit.paint.beam(low(at(i, j), 0.1), low(at(i + 1, j), 0.1), j % 2 ? 0.1 : 0.2, STEEL);
};
/** Trees of steel: a post, four arms with a strip of light on each, and twigs that carry the glass. */
const trees = (kit: Kit, y: Yard): void => {
  for (const [x, q] of y.trees) {
    const fork: Spot = [x, q, y.fork],
      thick = 0.72;
    kit.paint.block([x, q], 0, [-thick / 2, thick / 2], [-thick / 2, thick / 2], [y.foot, y.fork + 0.2], STEEL);
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        const reach = y.reach,
          ex = x + i * reach,
          ey = q + j * reach,
          end: Spot = [ex, ey, glassOver(y, ex, ey) - 0.3],
          mid = fork.map((v, k) => v + (end[k] - v) * SPLIT) as unknown as Spot,
          lit = (s: number): Spot => fork.map((v, k) => v + (end[k] - v) * s - (k === 2 ? 0.42 : 0)) as unknown as Spot;
        kit.paint.beam(fork, end, 0.42, STEEL);
        kit.glow.beam(lit(0.14), lit(0.5), 0.2, GREY(1.15));
        for (const [dx, dy] of [
          [i * reach * 0.1, -j * reach * 0.35],
          [-i * reach * 0.35, j * reach * 0.1],
        ]) {
          const tx = ex + dx - i * reach * 0.1,
            ty = ey + dy - j * reach * 0.1;
          kit.paint.beam(mid, [tx, ty, glassOver(y, tx, ty) - 0.3], 0.2, STEEL);
        }
      }
  }
};
/** An old courtyard under a new roof of glass, round the rooms that stand in it and over them. */
export const yardUp = function* (kit: Kit, y: Yard): Generator<"frame", void> {
  const [x0, y0, x1, y1] = y.box,
    [a, b, c, d] = y.over,
    deck = y.foot + 0.02;
  for (const [p, q, r, s] of [
    [x0, y0, x1, b],
    [x0, d, x1, y1],
    [x0, b, a, d],
    [c, b, x1, d],
  ])
    kit.paint.quad(
      [
        [p, q, deck],
        [r, q, deck],
        [r, s, deck],
        [p, s, deck],
      ],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      [0.2, 0.19, 0.18],
    );
  walls(kit, y);
  yield "frame";
  roof(kit, y);
  yield "frame";
  trees(kit, y);
};
