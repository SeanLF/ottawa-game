import type { Kit } from "./fittings.ts";
import type { Point, Segment } from "./plan.ts";
import type { Spot, Tint } from "./shell.ts";

const ROWS = 7,
  /** How much the cloth hangs through between the eaves and the ridge. */ SAG = 1.45,
  SCALLOP = 0.6,
  DROP = 0.42,
  OUT = 0.07,
  WHITE: Tint = [1, 1, 1],
  CORD: Tint = [1.1, 1.1, 1.1];
/** A striped cloth over a room, like the roof of a tent: it climbs from all four walls to a ridge along the middle, its stripes run on from those of the walls, and an edge of scallops hangs down along them. */
export const tent = (
  kit: Kit,
  [x0, y0, x1, y1]: readonly [number, number, number, number],
  walls: readonly Segment[],
  foot: number,
  low: number,
  high: number,
): void => {
  const along = x1 - x0 >= y1 - y0,
    half = Math.min(x1 - x0, y1 - y0) / 2,
    mx = (x0 + x1) / 2,
    my = (y0 + y1) / 2;
  const ridge = (x: number, y: number): Point =>
    along ? [Math.max(x0 + half, Math.min(x1 - half, x)), my] : [mx, Math.max(y0 + half, Math.min(y1 - half, y))];
  for (const wall of walls) {
    const [ax, ay, bx, by] = wall,
      long = Math.hypot(bx - ax, by - ay),
      n = Math.round(long / SCALLOP),
      at = (s: number): Point => [ax + (bx - ax) * s, ay + (by - ay) * s],
      spots = [...new Set([0, half / long, 1 - half / long, 1, ...Array.from({ length: 9 }, (_, k) => k / 8)])].sort(
        (a, b) => a - b,
      );
    const rows = Array.from({ length: ROWS + 1 }, (_, j) => {
      const v = j / ROWS;
      return spots.map((s): Spot => {
        const [x, y] = at(s),
          [p, q] = ridge(x, y);
        return [x + (p - x) * v, y + (q - y) * v, foot + low + (high - low) * v ** SAG];
      });
    });
    kit.vault.sheet(
      rows,
      (j) => {
        const v = 0.8 + (0.2 * j) / ROWS;
        return [v, v, v];
      },
      (j, k) => {
        const [x, y] = [rows[j][k][0] - ax, rows[j][k][1] - ay];
        return [(x * (bx - ax) + y * (by - ay)) / long, low + j];
      },
    );
    const edge: Point[] = [
      [0, low],
      [long, low],
      ...Array.from({ length: n * 6 + 1 }, (_, k): Point => {
        const s = 1 - k / (n * 6);
        return [s * long, low - DROP * (0.55 + 0.45 * Math.abs(Math.sin(s * n * Math.PI)))];
      }),
    ];
    kit.vault.face(wall, foot, [...edge.slice(2).reverse(), edge[1], edge[0]], [], WHITE, -OUT);
    kit.metal.course(
      [
        [bx, by],
        [ax, ay],
      ],
      [
        [0, foot + low - 0.03],
        [OUT + 0.03, foot + low - 0.03],
        [OUT + 0.03, foot + low + 0.03],
        [0, foot + low + 0.03],
      ],
      CORD,
    );
  }
};
