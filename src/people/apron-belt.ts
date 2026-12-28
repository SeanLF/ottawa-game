import { CylinderGeometry } from "three";
import { BELT, BLACK, CHASSIS, SEAT, STEEL, WHITE, YELLOW } from "./apron-paint.ts";
import { beacon, guard, helm, lamps, roll, seat, slab, soft, type Make, type Wheel } from "./apron-parts.ts";
import { p3 } from "./shapes.ts";
import type { Builder } from "./works-tractor-block.ts";

const WHEELS = [1.1, -2.9].flatMap((z) => [-0.9, 0.9].map((x): Wheel => [x, 0.4, z, 0.4])),
  LEAN = 0.2;
const high = (z: number) => 1.9 + (z - 0.2) * Math.tan(LEAN);
const chassis = (b: Builder) => {
  slab(
    b,
    [
      [-3.5, 0.4],
      [1.9, 0.4],
      [1.9, 0.66],
      [-3.5, 0.66],
    ],
    [-0.62, 0.62],
    CHASSIS,
  );
  slab(
    b,
    [
      [-3.6, 0.62],
      [-2.1, 0.62],
      [-2.1, 0.96],
      [-3.5, 0.96],
    ],
    [-0.68, 0.68],
    WHITE,
    0.06,
  );
  slab(
    b,
    [
      [0.2, 0.62],
      [2.1, 0.62],
      [2.1, 0.86],
      [1.85, 1.02],
      [0.2, 1.02],
    ],
    [-0.68, 0.68],
    WHITE,
    0.07,
  );
  slab(
    b,
    [
      [-2.1, 0.62],
      [0.2, 0.62],
      [0.2, 0.74],
      [-2.1, 0.74],
    ],
    [-0.98, 0.7],
    STEEL,
    0.02,
  );
  for (const [x, , z] of WHEELS) guard(b, [x, z, 0.4], 0.32, YELLOW);
};
const conveyor = (b: Builder) => {
  const lie = { rx: -LEAN };
  b.box(0.98, 0.12, 7.7, CHASSIS, 0.14, high(0.2) - 0.08, 0.2, lie);
  b.box(0.86, 0.05, 7.66, BELT, 0.14, high(0.2) + 0.02, 0.2, lie);
  for (const x of [-0.4, 0.68]) {
    soft(b, [0.07, 0.2, 7.8], YELLOW, [x, high(0.2) + 0.02, 0.2], { round: 0.025, tilt: -LEAN });
    for (let k = 0; k <= 8; k += 1) {
      const z = -3.3 + k * 0.87;
      b.tube([p3(x, high(z), z), p3(x, high(z) + 0.3, z)], 0.018, STEEL);
    }
    b.tube([p3(x, high(-3.3) + 0.3, -3.3), p3(x, high(3.66) + 0.3, 3.66)], 0.022, STEEL);
  }
  for (const z of [-3.6, 4])
    b.add(new CylinderGeometry(0.11, 0.11, 0.96, b.fine ? 14 : 6), BLACK, {
      m: b.at(0.14, high(z), z, 0, 0, Math.PI / 2),
    });
};
const struts = (b: Builder) => {
  for (const x of [-0.2, 0.5])
    for (const [foot, head] of [
      [-2.6, -2.2],
      [0.5, 1.7],
    ]) {
      const top = p3(x, high(head) - 0.12, head),
        low = p3(x, 0.7, foot);
      b.tube([low, low.clone().lerp(top, 0.6)], 0.07, CHASSIS);
      b.tube([low.clone().lerp(top, 0.55), top], 0.04, STEEL);
    }
};
const cab = (b: Builder) => {
  seat(b, [-0.7, 1.08, -0.9], SEAT);
  soft(b, [0.52, 0.28, 0.46], CHASSIS, [-0.7, 0.88, -0.9]);
  soft(b, [0.54, 0.5, 0.2], WHITE, [-0.7, 1, -0.1], { round: 0.07 });
  helm(b, -0.7, 1.36, -0.34);
  b.tube([p3(-0.97, 0.74, -1.5), p3(-0.97, 1.3, -1.5), p3(-0.97, 1.3, -0.1), p3(-0.97, 0.74, -0.1)], 0.025, STEEL);
};
export const belt: Make = {
  row: { id: "apron-belt", front: 4.1, rear: -3.6, tall: 3.05, wide: 2.1, wheels: WHEELS },
  draw: (b: Builder) => {
    chassis(b);
    conveyor(b);
    struts(b);
    cab(b);
    lamps(b, 0.45, 0.8, [2.11, -3.6]);
    beacon(b, 0.5, 1.02, 1.8);
    roll(b, WHEELS, 0.28, STEEL);
  },
};
