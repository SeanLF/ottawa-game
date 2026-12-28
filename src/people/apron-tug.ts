import { BLACK, CHASSIS, SEAT, STEEL, WHITE, YELLOW } from "./apron-paint.ts";
import { beacon, guard, helm, lamps, roll, seat, slab, soft, type Make, type Wheel } from "./apron-parts.ts";
import { p3 } from "./shapes.ts";
import type { Builder } from "./works-tractor-block.ts";

const WHEELS = [-0.85, 0.85].flatMap((z) => [-0.57, 0.57].map((x): Wheel => [x, 0.33, z, 0.33]));
const body = (b: Builder) => {
  slab(
    b,
    [
      [-1.42, 0.3],
      [1.42, 0.3],
      [1.42, 0.5],
      [-1.42, 0.5],
    ],
    [-0.42, 0.42],
    CHASSIS,
  );
  slab(
    b,
    [
      [-1.45, 0.48],
      [-0.6, 0.48],
      [-0.6, 0.98],
      [-1.38, 0.98],
      [-1.45, 0.9],
    ],
    [-0.44, 0.44],
    WHITE,
    0.05,
  );
  slab(
    b,
    [
      [0.42, 0.48],
      [1.46, 0.48],
      [1.5, 0.82],
      [1.36, 1.03],
      [0.42, 1.14],
    ],
    [-0.46, 0.46],
    WHITE,
    0.07,
  );
  slab(
    b,
    [
      [-0.6, 0.48],
      [0.42, 0.48],
      [0.42, 0.56],
      [-0.6, 0.56],
    ],
    [-0.68, 0.68],
    STEEL,
    0.02,
  );
  for (const [x, , z] of WHEELS) guard(b, [x * 1.03, z, 0.33], 0.28, YELLOW);
  soft(b, [1.34, 0.16, 0.14], CHASSIS, [0, 0.42, 1.43], { round: 0.05 });
  soft(b, [1.34, 0.14, 0.12], CHASSIS, [0, 0.42, -1.42], { round: 0.04 });
};
const cab = (b: Builder) => {
  seat(b, [-0.12, 0.84, -0.42], SEAT);
  soft(b, [0.5, 0.26, 0.4], CHASSIS, [-0.12, 0.66, -0.4]);
  soft(b, [0.86, 0.18, 0.14], BLACK, [0, 1.16, 0.46], { round: 0.05, tilt: -0.35 });
  helm(b, -0.14, 1.19, 0.24);
  for (const x of [-0.54, 0.54]) {
    b.tube([p3(x * 0.8, 1.05, 0.48), p3(x, 1.76, 0.3)], 0.028, CHASSIS);
    b.tube([p3(x * 0.8, 0.98, -0.95), p3(x, 1.76, -0.85)], 0.028, CHASSIS);
  }
  soft(b, [1.2, 0.07, 1.36], WHITE, [0, 1.79, -0.28], { round: 0.033 });
};
const rear = (b: Builder) => {
  b.box(0.16, 0.07, 0.14, STEEL, 0, 0.42, -1.5);
  b.tube([p3(0, 0.34, -1.52), p3(0, 0.55, -1.52)], 0.022, BLACK);
  for (let k = 0; k < 4; k += 1) b.box(0.6, 0.025, 0.02, BLACK, 0, 0.6 + k * 0.08, 1.5);
};
export const tug: Make = {
  row: { id: "apron-tug", front: 1.52, rear: -1.58, tall: 1.92, wide: 1.4, wheels: WHEELS },
  draw: (b: Builder) => {
    body(b);
    cab(b);
    rear(b);
    lamps(b, 0.34, 0.91, [1.49, -1.46]);
    beacon(b, 0.3, 1.85, -0.3);
    roll(b, WHEELS, 0.25, STEEL);
  },
};
