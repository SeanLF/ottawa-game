import { CylinderGeometry, TorusGeometry } from "three";
import { BLACK, CHASSIS, LENS, RED, STEEL, WHITE, YELLOW } from "./apron-paint.ts";
import { beacon, guard, roll, slab, soft, type Make, type Wheel } from "./apron-parts.ts";
import { KIND, p3 } from "./shapes.ts";
import type { Builder } from "./works-tractor-block.ts";

const WHEELS = [0.72, -0.72].flatMap((z) => [-0.72, 0.72].map((x): Wheel => [x, 0.3, z, 0.3]));
const body = (b: Builder) => {
  soft(b, [1.24, 0.16, 2.4], CHASSIS, [0, 0.42, -0.05]);
  slab(
    b,
    [
      [-1.2, 0.48],
      [1.05, 0.48],
      [1.05, 1.28],
      [0.82, 1.5],
      [-1.05, 1.5],
      [-1.2, 1.35],
    ],
    [-0.62, 0.62],
    YELLOW,
    0.09,
  );
  soft(b, [1.1, 0.05, 1.5], WHITE, [0, 1.52, -0.25], { round: 0.022 });
  for (const [x, , z] of WHEELS) guard(b, [x, z, 0.3], 0.26, CHASSIS);
  for (let k = 0; k < 7; k += 1)
    for (const s of [-1, 1]) b.box(0.02, 0.035, 0.8, BLACK, s * 0.625, 0.74 + k * 0.085, -0.45);
};
const fittings = (b: Builder) => {
  soft(b, [0.04, 0.5, 0.46], STEEL, [0.63, 1, 0.5], { round: 0.015 });
  for (let k = 0; k < 6; k += 1)
    b.box(0.02, 0.06, 0.06, k % 2 ? RED : LENS, 0.66, 1.12 - Math.floor(k / 2) * 0.14, 0.38 + (k % 2) * 0.22);
  b.add(new CylinderGeometry(0.07, 0.07, 0.4, b.fine ? 12 : 6), BLACK, { m: b.at(-0.36, 1.7, -0.8) });
  b.add(new TorusGeometry(0.22, 0.06, b.fine ? 8 : 4, b.fine ? 20 : 8), BLACK, {
    m: b.at(-0.68, 0.98, 0.62, 0, Math.PI / 2),
  });
  for (const x of [-0.3, 0.3]) b.tube([p3(x, 0.4, 1.1), p3(0, 0.4, 1.82)], 0.03, CHASSIS);
  b.add(new TorusGeometry(0.08, 0.025, 6, b.fine ? 16 : 8), STEEL, { m: b.at(0, 0.4, 1.88, Math.PI / 2) });
  for (const x of [-0.45, 0.45]) b.box(0.12, 0.09, 0.04, RED, x, 0.62, -1.21, { kind: KIND.brake });
};
export const gpu: Make = {
  row: { id: "apron-gpu", front: 1.9, rear: -1.25, tall: 1.9, wide: 1.7, wheels: WHEELS },
  draw: (b: Builder) => {
    body(b);
    fittings(b);
    beacon(b, 0.3, 1.57, 0.4);
    roll(b, WHEELS, 0.2, STEEL);
  },
};
