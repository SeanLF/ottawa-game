import type { Kit } from "./fittings.ts";
import type { Point } from "./plan.ts";
import type { Spot, Tint } from "./shell.ts";

export interface Girders {
  /** The underside of the trusses, metres over the floor. */ low: number /** Metres between two posts of a truss. */;
  step: number /** Where trusses run from side to side, and from front to back. */;
  across: readonly number[];
  along: readonly number[] /** Half of a square of sky between them, and its middles. */;
  light: number;
  lights: readonly Point[];
}
const GREY = (v: number): Tint => [v, v, v],
  CHORD = 0.34,
  POST = 0.18;
/** A flat roof of boards, with squares of sky in it, on trusses of steel that cross. */
export const girders = (
  kit: Kit,
  [x0, y0, x1, y1]: readonly [number, number, number, number],
  foot: number,
  high: number,
  { low, step, across, along, light, lights }: Girders,
): void => {
  const top = foot + high,
    xs = [...new Set([x0, ...lights.flatMap(([x]) => [x - light, x + light]), x1])].sort((a, b) => a - b),
    ys = [...new Set([y0, ...lights.flatMap(([, y]) => [y - light, y + light]), y1])].sort((a, b) => a - b),
    sky = (x: number, y: number): boolean =>
      lights.some(([a, b]) => Math.abs(a - x) < light && Math.abs(b - y) < light);
  const lid = (a: number, b: number, c: number, d: number, up: number): [Spot, Spot, Spot, Spot] => [
    [a, b, up],
    [c, b, up],
    [c, d, up],
    [a, d, up],
  ];
  for (let i = 1; i < xs.length; i += 1)
    for (let j = 1; j < ys.length; j += 1) {
      const [a, b, c, d] = [xs[i - 1], ys[j - 1], xs[i], ys[j]];
      if (!sky((a + c) / 2, (b + d) / 2)) {
        kit.wood.quad(
          lid(a, b, c, d, top),
          [
            [b, a],
            [b, c],
            [d, c],
            [d, a],
          ],
          GREY(1.1),
        );
        continue;
      }
      kit.glass.quad(
        lid(a, b, c, d, top + 0.6),
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        GREY(1),
      );
      for (const [p, q, r, s] of [
        [a, b, c, b],
        [c, b, c, d],
        [c, d, a, d],
        [a, d, a, b],
      ])
        kit.trim.quad(
          [
            [p, q, top],
            [r, s, top],
            [r, s, top + 0.6],
            [p, q, top + 0.6],
          ],
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ],
          GREY(1),
        );
    }
  const truss = (a: Point, b: Point): void => {
    const many = 2 * Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step / 2)),
      at = (k: number, up: number): Spot => [a[0] + ((b[0] - a[0]) * k) / many, a[1] + ((b[1] - a[1]) * k) / many, up],
      under = foot + low + CHORD / 2,
      over = top - 0.18,
      line: [number, number, number, number] = [...a, ...b];
    kit.metal.box(line, foot + low, foot + low + CHORD, CHORD, GREY(1));
    kit.metal.box(line, over - 0.12, over + 0.12, CHORD * 0.8, GREY(0.9));
    for (let k = 0; k <= many; k += 1) {
      const [x, y] = at(k, 0);
      kit.metal.block([x, y], 0, [-POST / 2, POST / 2], [-POST / 2, POST / 2], [under, over], GREY(0.95));
    }
    for (let k = 0; k < many; k += 1)
      kit.metal.beam(at(k, k % 2 ? over : under), at(k + 1, k % 2 ? under : over), POST, GREY(1.05));
  };
  for (const y of across) truss([x0, y], [x1, y]);
  for (const x of along) truss([x, y0], [x, y1]);
};
