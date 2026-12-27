import type { Kit } from "./fittings.ts";
import type { Mason } from "./mason.ts";
import type { Point } from "./plan.ts";
import type { Spot, Tint } from "./shell.ts";

/** One half of a curved roof, from the wall to the ridge: metres from its middle, and height over the floor. */
type Half = readonly Point[];
export interface Arches {
  /** The roof from the wall up to a band of windows, and from their top to the ridge. */ line: Half;
  crest: Half /** The lower edge of an arch, from the floor to the ridge. */;
  chord: Half /** Where along the hall the arches stand. */;
  at: readonly number[] /** How wide a window of the band is. */;
  pane: number;
}
const GREY = (v: number): Tint => [v, v, v],
  FLAT: [number, number][] = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ],
  /** Bars in a half of an arch, and how many of them are over the foot of the windows, how far it hangs under the roof, and how thick and wide its edges and its bars are. */ BARS = 15,
  OVER = 4,
  UNDER = 0.24,
  EDGE = 0.2,
  WIDE = 0.34,
  BAR = 0.09;
export const halfOf = ({ line, crest }: Pick<Arches, "line" | "crest">): Half => [...line, ...crest];
/** A line cut into pieces of one length. */
export const evenly = (line: Half, many: number): Point[] => {
  const steps = line.slice(1).map(([x, y], k) => Math.hypot(x - line[k][0], y - line[k][1])),
    whole = steps.reduce((a, b) => a + b, 0);
  return Array.from({ length: many + 1 }, (_, n): Point => {
    let left = (whole * n) / many,
      k = 0;
    while (k < steps.length - 1 && left > steps[k]) {
      left -= steps[k];
      k += 1;
    }
    const s = Math.min(1, left / steps[k]),
      [a, b] = [line[k], line[k + 1]];
    return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s];
  });
};
/** A curved roof of boards on arches of steel lattice, with a band of windows on both sides of its ridge. */
export const arches = (
  kit: Kit,
  [x0, y0, x1, y1]: readonly [number, number, number, number],
  foot: number,
  { line, crest, chord, at, pane }: Arches,
): void => {
  const mid = (y0 + y1) / 2,
    n = Math.round((x1 - x0) / pane),
    each = (x1 - x0) / n,
    low = line[line.length - 1],
    high = crest[0];
  /** A bar of an arch that stands at x. */
  const bar = (m: Mason, x: number, [a, b]: Point, [c, d]: Point, thick: number, wide: number, tint: Tint): void => {
    const l = Math.hypot(c - a, d - b) || 1,
      p = ((-(d - b) / l) * thick) / 2,
      q = (((c - a) / l) * thick) / 2,
      w = wide / 2,
      on = (y: number, z: number, e: number): Spot => [x + e * w, y, z];
    for (const e of [-1, 1])
      m.quad([on(a - p, b - q, e), on(c - p, d - q, e), on(c + p, d + q, e), on(a + p, b + q, e)], FLAT, tint);
    for (const e of [-1, 1])
      m.quad(
        [
          on(a + e * p, b + e * q, -1),
          on(c + e * p, d + e * q, -1),
          on(c + e * p, d + e * q, 1),
          on(a + e * p, b + e * q, 1),
        ],
        FLAT,
        tint,
      );
  };
  const bend: Point = [low[0] - UNDER, low[1] - UNDER],
    outer = [
      ...evenly(
        [
          [line[0][0] - UNDER, 0],
          ...line.slice(0, -1).map(([v, z]): Point => [v - UNDER * 0.7, z - UNDER * 0.7]),
          bend,
        ],
        BARS - OVER,
      ),
      ...evenly([bend, ...crest.map(([v, z]): Point => [Math.max(0, v - UNDER), z - UNDER])], OVER).slice(1),
    ],
    inner = evenly(chord, BARS);
  for (const e of [-1, 1]) {
    const up = ([v, z]: Point): Point => [mid + e * v, foot + z];
    for (const part of [line, crest])
      for (let k = 1; k < part.length; k += 1) {
        const [a, b] = [up(part[k - 1]), up(part[k])],
          long = Math.hypot(b[0] - a[0], b[1] - a[1]);
        kit.wood.quad(
          [
            [x0, ...a],
            [x1, ...a],
            [x1, ...b],
            [x0, ...b],
          ],
          [
            [0, x0],
            [0, x1],
            [long, x1],
            [long, x0],
          ],
          GREY(1),
        );
      }
    for (const p of [...line.slice(1, -1), ...crest.slice(1, -1)]) {
      const [y, z] = up(p);
      kit.trim.box([x0, y, x1, y], z - 0.26, z - 0.02, 0.14, GREY(0.9));
    }
    const y = mid + e * low[0],
      [sill, head] = [foot + low[1] + 0.35, foot + high[1] - 0.3];
    for (const [a, b] of [
      [foot + low[1] - 0.1, sill],
      [head, foot + high[1] + 0.05],
    ])
      kit.trim.box([x0, y, x1, y], a, b, 0.2, GREY(0.95));
    kit.glass.quad(
      [
        [x0, y + e * 0.05, sill],
        [x1, y + e * 0.05, sill],
        [x1, y + e * 0.05, head],
        [x0, y + e * 0.05, head],
      ],
      [
        [0, 0],
        [n, 0],
        [n, 1],
        [0, 1],
      ],
      GREY(1),
    );
    for (let k = 0; k <= n; k += 1) {
      const x = x0 + each * k;
      kit.trim.block([x, y], 0, [-0.1, 0.1], [-0.07, 0.07], [sill, head], GREY(0.95));
      if (k < n) kit.metal.block([x + each / 2, y], 0, [-0.03, 0.03], [-0.04, 0.04], [sill, head], GREY(0.6));
    }
    kit.metal.box([x0, y, x1, y], (sill + head) / 2 - 0.03, (sill + head) / 2 + 0.03, 0.06, GREY(0.6));
    for (const x of at)
      for (let k = 0; k < BARS; k += 1) {
        const [a, b, c, d] = [outer[k], outer[k + 1], inner[k], inner[k + 1]].map(up);
        bar(kit.trim, x, a, b, EDGE, WIDE, GREY(1));
        bar(kit.trim, x, c, d, EDGE, WIDE, GREY(1));
        bar(kit.trim, x, c, b, BAR, BAR * 1.4, GREY(0.92));
        if (k) bar(kit.trim, x, a, c, BAR, BAR * 1.4, GREY(0.92));
      }
  }
  for (const x of at)
    bar(kit.trim, x, [mid, foot + outer[BARS][1]], [mid, foot + inner[BARS][1]], BAR, BAR * 1.4, GREY(0.92));
};
