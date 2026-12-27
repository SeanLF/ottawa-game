import type { Kit } from "./fittings.ts";
import type { Point } from "./plan.ts";
import type { Spot, Tint } from "./shell.ts";

const GREY = (v: number): Tint => [v, v, v],
  ROWS = 3,
  BEAM = 0.24,
  SLIM = 0.15;
/** The end wall under such a roof. */
export const under = (long: number, low: number, high: number): Point[] => [
  [0, 0],
  [long, 0],
  [long, low],
  [long / 2, high],
  [0, low],
];
/** A roof of boards that climbs from both long sides of a room to a ridge along it, on trusses of timber: `bays` spaces between them. */
export const trusses = (
  kit: Kit,
  [x0, y0, x1, y1]: readonly [number, number, number, number],
  foot: number,
  low: number,
  high: number,
  bays: number,
): void => {
  const mid = (x0 + x1) / 2,
    half = (x1 - x0) / 2,
    rise = (e: number, u: number): [number, number] => [mid + e * half * (1 - u), foot + low + (high - low) * u],
    long = Math.hypot(half, high - low);
  for (const e of [-1, 1]) {
    kit.wood.quad(
      [[...swap(rise(e, 0), y0)], [...swap(rise(e, 0), y1)], [...swap(rise(e, 1), y1)], [...swap(rise(e, 1), y0)]],
      [
        [0, y0],
        [0, y1],
        [long, y1],
        [long, y0],
      ],
      GREY(1),
    );
    for (let j = 0; j <= ROWS; j += 1) {
      const [x, z] = rise(e, j / (ROWS + 0.4));
      kit.wood.box([x, y0, x, y1], z - 0.26, z - 0.06, SLIM, GREY(0.86));
    }
  }
  for (let k = 0; k <= bays; k += 1) {
    const y = y0 + ((y1 - y0) * k) / bays,
      at = ([x, z]: readonly [number, number], down = 0.32): Spot => [x, y, z - down],
      tie = foot + low - 0.1;
    kit.wood.box([x0, y, x1, y], tie - 0.32, tie, BEAM, GREY(0.8));
    kit.wood.block([mid, y], 0, [-0.1, 0.1], [-BEAM / 2, BEAM / 2], [tie, foot + high - 0.1], GREY(0.84));
    for (const e of [-1, 1]) {
      kit.wood.beam(at(rise(e, 0.02)), at(rise(e, 1)), BEAM, GREY(0.82));
      kit.wood.beam([mid + e * 0.1, y, tie + 0.15], at(rise(e, 0.5), 0.42), SLIM, GREY(0.9));
      kit.wood.block(
        [mid + e * half * 0.5, y],
        0,
        [-0.06, 0.06],
        [-SLIM / 2, SLIM / 2],
        [tie, rise(e, 0.5)[1] - 0.4],
        GREY(0.9),
      );
      kit.metal.block(
        [mid + e * (half - 0.24), y],
        0,
        [-0.16, 0.16],
        [-BEAM / 2 - 0.012, BEAM / 2 + 0.012],
        [tie - 0.26, tie - 0.06],
        GREY(0.5),
      );
    }
  }
};
const swap = ([x, z]: readonly [number, number], y: number): Spot => [x, y, z];
