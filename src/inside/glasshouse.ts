import type { Kit } from "./fittings.ts";
import type { Point, Segment } from "./plan.ts";
import type { Spot, Tint } from "./shell.ts";

const ROWS = 3,
  THICK = 0.07,
  GREY = (v: number): Tint => [v, v, v];
/** A roof of glass over a room, like that of a winter garden: ribs climb from all four walls to a ridge along the middle, `bay` metres apart, with bars across them and the sky behind. */
export const glasshouse = (
  kit: Kit,
  [x0, y0, x1, y1]: readonly [number, number, number, number],
  walls: readonly Segment[],
  foot: number,
  low: number,
  high: number,
  bay: number,
): void => {
  const along = x1 - x0 >= y1 - y0,
    half = Math.min(x1 - x0, y1 - y0) / 2,
    mx = (x0 + x1) / 2,
    my = (y0 + y1) / 2;
  const ridge = (x: number, y: number): Point =>
    along ? [Math.max(x0 + half, Math.min(x1 - half, x)), my] : [mx, Math.max(y0 + half, Math.min(y1 - half, y))];
  for (const [ax, ay, bx, by] of walls) {
    const n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / bay)),
      at = (k: number, v: number): Spot => {
        const x = ax + ((bx - ax) * k) / n,
          y = ay + ((by - ay) * k) / n,
          [p, q] = ridge(x, y);
        return [x + (p - x) * v, y + (q - y) * v, foot + low + (high - low) * v];
      };
    for (let k = 0; k <= n; k += 1) {
      kit.trim.beam(at(k, 0), at(k, 1), k % n ? THICK : THICK * 1.6, GREY(1.02));
      if (k === n) break;
      for (let j = 0; j < ROWS; j += 1) {
        const u = j / ROWS,
          v = (j + 1) / ROWS;
        kit.glass.quad(
          [at(k, u), at(k + 1, u), at(k + 1, v), at(k, v)],
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ],
          GREY(0.9 + 0.07 * ((k * 5 + j * 3) % 3)),
        );
        if (j) kit.trim.beam(at(k, u), at(k + 1, u), THICK * 0.7, GREY(0.98));
      }
    }
    kit.trim.course(
      [
        [bx, by],
        [ax, ay],
      ],
      [
        [0, foot + low - 0.32],
        [0.08, foot + low - 0.3],
        [0.08, foot + low - 0.1],
        [0.2, foot + low - 0.04],
        [0.2, foot + low + 0.05],
        [0, foot + low + 0.08],
      ],
      GREY(1.04),
    );
  }
  const [a, b] = [ridge(x0, y0), ridge(x1, y1)];
  if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.1)
    kit.trim.box([...a, ...b], foot + high - 0.12, foot + high + 0.04, 0.16, GREY(1.04));
};
