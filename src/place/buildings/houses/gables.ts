import type { Row } from "./house-schema.ts";
import { dim, type Frame, flat, pane, type Sink, type Tone } from "./mesh-builder.ts";
import { type Hole, hood, outline, window } from "./wall-openings.ts";

type Gables = NonNullable<Row["roof"]["gables"]>;
type Point = readonly [u: number, v: number];
export interface Slope {
  from: number;
  to: number;
  low: number;
  pitch: number;
  far: number;
}
export interface Gable {
  at: number;
  half: number;
  high: number;
  deep: number;
  hipped: boolean;
  line: Point[];
  holes: Hole[];
}
const UNDER = 0.95,
  ALONE = { at: [0.5], wide: 0.56 },
  LEAST = { front: 8, half: 1.15, high: 1.3 },
  BOARD = 0.18;
const OUT = 0.3;
export const gablesOn = (
  [u0, u1]: readonly [number, number],
  { from, to, low, pitch, far }: Slope,
  { line, rise, panes, ...set }: Gables,
): Gable[] => {
  const long = u1 - u0,
    { at, wide } = long < LEAST.front ? ALONE : set,
    half = (long * wide) / 2;
  if (half < LEAST.half) return [];
  const all = at.map((share): Gable => {
    const mid = u0 + long * share,
      high = Math.min(half * rise, far * pitch * UNDER),
      left = line.map(([u, v]): Point => [mid - half * (1 - u), low + high * v]),
      right = left.slice(0, -1).map(([u, v]): Point => [2 * mid - u, v]);
    return {
      at: mid,
      half,
      high,
      deep: high / pitch,
      hipped: mid < from || mid > to,
      line: [...left, ...right.reverse()],
      holes: Array.from({ length: panes.n }, (_, k) => {
        const u = mid + (k - (panes.n - 1) / 2) * panes.each,
          v0 = low + high * panes.foot;
        return { u0: u - panes.half, u1: u + panes.half, v0, v1: v0 + high * panes.tall, shape: "round" as const };
      }),
    };
  });
  return all.every(({ high }) => high >= LEAST.high) ? all : [];
};
const BESIDE = 1;
export const between = (slope: Slope, all: readonly Gable[]): Slope | null => {
  const edges = all.flatMap(({ at, half }) => [at - half, at + half]),
    gaps = [-Infinity, ...edges, Infinity],
    rooms = Array.from({ length: gaps.length / 2 }, (_, k) => ({
      from: Math.max(slope.from, gaps[k * 2] + BESIDE),
      to: Math.min(slope.to, gaps[k * 2 + 1] - BESIDE),
    })).filter((r) => r.to >= r.from),
    [best] = rooms.sort((a, b) => b.to - b.from - (a.to - a.from));
  return best ? { ...slope, ...best } : null;
};
export const gables = (
  s: Sink,
  f: Frame,
  all: readonly Gable[],
  { tone, wall, trim, seed, bare = false }: { tone: Tone; wall: Tone; trim: Tone; seed: number; bare?: boolean },
): void => {
  all.forEach(({ line, holes, deep, hipped }, k) => {
    const back = [...line].reverse();
    if (hipped)
      flat(
        s,
        f,
        line.map(([u, v]) => [u, v, -deep] as const),
        wall,
      );
    flat(
      s,
      f,
      back.map(([u, v]) => [u, v, 0.01] as const),
      wall,
    );
    for (let n = 1; n < line.length; n += 1) {
      const [p, q] = [line[n - 1], line[n]];
      flat(
        s,
        f,
        [
          [p[0], p[1], OUT],
          [q[0], q[1], OUT],
          [q[0], q[1], -deep],
          [p[0], p[1], -deep],
        ],
        tone,
        true,
      );
      flat(
        s,
        f,
        [
          [p[0], p[1] - BOARD, OUT],
          [q[0], q[1] - BOARD, OUT],
          [q[0], q[1], OUT],
          [p[0], p[1], OUT],
        ],
        trim,
        true,
      );
      if (!bare)
        flat(
          s,
          f,
          [
            [p[0], p[1] - BOARD, 0],
            [q[0], q[1] - BOARD, 0],
            [q[0], q[1] - BOARD, OUT],
            [p[0], p[1] - BOARD, OUT],
          ],
          dim(trim, 0.6),
          true,
        );
    }
    holes.forEach((h, n) => {
      const own = seed + k * 0.31 + n * 0.17;
      if (bare) pane(s, f, outline(h), 0.04, -1, own, h.v0);
      else {
        window(s, f, h, -0.04, [1, 2], trim, own);
        hood(s, f, h, 0.02, 0.18, 0.07, 0, trim);
      }
    });
  });
};
