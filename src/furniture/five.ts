import type { BufferGeometry } from "three";
import { type Bead, block, disc, joined, limb, PAINT } from "./forms.ts";

const BRONZE = "#4b453e",
  COAT = "#5f5850",
  PAPER = "#8a8274",
  STONE = "#b5b0a5",
  SIZE = 1.2;
type Spot = readonly [x: number, y: number, z: number];
type Put = (g: BufferGeometry) => BufferGeometry;
/** A little larger than life, turned and set down at its place. */
const put =
  (x: number, z: number, turn: number): Put =>
  (g) =>
    g.scale(SIZE, SIZE, SIZE).rotateY(turn).translate(x, 0, z);
const part = (dye: string, near: boolean, ...beads: Bead[]): BufferGeometry => limb(beads, dye, near, PAINT, 10);
const shoes = (y: number, z: number): BufferGeometry[] =>
  [-0.09, 0.09].map((x) => part(BRONZE, false, [x, y, z, 0.045], [x * 1.2, y - 0.01, z + 0.15, 0.036]));
const arm = (side: number, high: number, elbow: Spot, hand: Spot, fine: boolean): BufferGeometry =>
  part(COAT, fine, [side * 0.17, high, 0, 0.075], [...elbow, 0.058], [...hand, 0.042]);
const HATS = {
  bun: (y: number, z: number) => [
    part(BRONZE, false, [0, y + 0.03, z - 0.02, 0.105], [0, y + 0.05, z - 0.03, 0.1]),
    part(BRONZE, false, [0, y + 0.12, z - 0.07, 0.055], [0, y + 0.13, z - 0.07, 0.055]),
  ],
  cloche: (y: number, z: number, fine: boolean) => [
    part(COAT, fine, [0, y + 0.03, z - 0.01, 0.125], [0, y + 0.09, z - 0.01, 0.115]),
    disc(0.165, 0.025, COAT, fine).translate(0, y + 0.01, z),
  ],
  brim: (y: number, z: number, fine: boolean) => [
    part(COAT, fine, [0, y + 0.06, z - 0.01, 0.115], [0, y + 0.11, z - 0.01, 0.105]),
    disc(0.235, 0.022, COAT, fine).translate(0, y + 0.045, z),
  ],
  scarf: (y: number, z: number, fine: boolean) => [
    part(COAT, fine, [0, y + 0.02, z - 0.025, 0.112], [0, y - 0.1, z - 0.03, 0.085]),
  ],
};
interface Woman {
  hat: keyof typeof HATS;
  arms: readonly [elbow: Spot, hand: Spot][];
}
const head = (y: number, z: number, hat: Woman["hat"], fine: boolean): BufferGeometry[] => [
  part(BRONZE, false, [0, y - 0.2, z - 0.03, 0.05], [0, y - 0.08, z - 0.01, 0.05]),
  part(BRONZE, fine, [0, y - 0.05, z + 0.015, 0.07], [0, y + 0.04, z, 0.092]),
  ...HATS[hat](y, z, fine),
];
/** In a long coat down to the ankles. The faces of all five are left plain. */
const stands = ({ hat, arms }: Woman, fine: boolean): BufferGeometry[] => [
  ...shoes(0.05, 0.02),
  part(
    COAT,
    fine,
    [0, 0.14, 0, 0.12],
    [0, 0.145, 0, 0.215],
    [0, 0.5, 0, 0.195],
    [0, 0.9, 0, 0.175],
    [0, 1.08, 0, 0.155],
    [0, 1.28, 0, 0.175],
    [0, 1.4, 0, 0.12],
    [0, 1.44, 0, 0.06],
  ),
  part(COAT, false, [-0.13, 1.35, 0, 0.09], [0.13, 1.35, 0, 0.09]),
  ...head(1.6, 0.01, hat, fine),
  ...arms.map(([elbow, hand], k) => arm(k ? 1 : -1, 1.35, elbow, hand, fine)),
];
const chair = (): BufferGeometry[] => [
  block([0.46, 0.05, 0.44], [0, 0.45, 0], BRONZE),
  ...[-0.2, 0.2].flatMap((x) => [
    block([0.045, 0.45, 0.045], [x, 0.225, 0.19], BRONZE),
    block([0.045, 1.02, 0.045], [x, 0.51, -0.2], BRONZE),
  ]),
  block([0.44, 0.1, 0.035], [0, 0.98, -0.2], BRONZE),
  block([0.13, 0.46, 0.025], [0, 0.71, -0.2], BRONZE),
];
const sits = ({ hat, arms }: Woman, fine: boolean): BufferGeometry[] => [
  ...chair(),
  ...shoes(0.05, 0.44),
  part(COAT, fine, [0, 0.6, -0.04, 0.19], [0, 0.6, 0.3, 0.18]),
  part(COAT, fine, [0, 0.6, 0.33, 0.165], [0, 0.4, 0.42, 0.165], [0, 0.17, 0.45, 0.17], [0, 0.165, 0.45, 0.1]),
  part(
    COAT,
    fine,
    [0, 0.55, -0.04, 0.17],
    [0, 0.78, -0.03, 0.165],
    [0, 0.98, 0.0, 0.175],
    [0, 1.1, 0.02, 0.12],
    [0, 1.14, 0.02, 0.06],
  ),
  part(COAT, false, [-0.12, 1.05, 0.01, 0.085], [0.12, 1.05, 0.01, 0.085]),
  ...head(1.3, 0.05, hat, fine),
  ...arms.map(([elbow, hand], k) => arm(k ? 1 : -1, 1.05, elbow, hand, fine)),
];
const cup = (x: number, y: number, z: number): BufferGeometry => disc(0.045, 0.055, PAPER, false).translate(x, y, z);
/** She holds up the news. */
const five_reads = (fine: boolean): BufferGeometry => {
  const reads = put(0, 0, 0.35);
  return joined([
    ...stands(
      {
        hat: "scarf",
        arms: [
          [
            [-0.1, 1.12, 0.2],
            [0.2, 1.08, 0.26],
          ],
          [
            [0.34, 1.42, 0.12],
            [0.56, 1.62, 0.16],
          ],
        ],
      },
      fine,
    ).map(reads),
    reads(block([0.42, 0.56, 0.02], [0.46, 1.33, 0.2], PAPER, PAINT, [0, 0, -0.42])),
  ]);
};
/** She points at it. */
const five_points = (fine: boolean): BufferGeometry =>
  joined(
    stands(
      {
        hat: "brim",
        arms: [
          [
            [-0.44, 1.32, 0.1],
            [-0.76, 1.32, 0.16],
          ],
          [
            [0.38, 1.14, -0.04],
            [0.19, 0.98, 0.1],
          ],
        ],
      },
      fine,
    ).map(put(0, 0, -0.25)),
  );
const five_seat = (): BufferGeometry => joined([block([0.95, 0.56, 0.42], [0, 0.22, 0], STONE)]);
/** One offers her chair to whoever comes. */
const five_chair = (fine: boolean): BufferGeometry =>
  joined([
    ...stands(
      {
        hat: "bun",
        arms: [
          [
            [-0.27, 1.12, 0.06],
            [-0.18, 0.92, 0.16],
          ],
          [
            [0.3, 1.14, 0.12],
            [0.34, 0.98, 0.3],
          ],
        ],
      },
      fine,
    ).map(put(-0.45, 0, 1.2)),
    ...chair().map(put(0.35, 0.05, 0.6)),
  ]);
/** Two drink tea and there is a cup for one more. */
const five_tea = (fine: boolean): BufferGeometry =>
  joined([
    disc(0.5, 0.045, BRONZE, fine).translate(0, 0.9, 0),
    disc(0.3, 0.035, BRONZE, false).translate(0, 0.4, 0),
    ...[0, 1, 2, 3].map((k) => {
      const a = (k + 0.5) * (Math.PI / 2);
      return part(
        BRONZE,
        false,
        [Math.cos(a) * 0.36, 0.9, Math.sin(a) * 0.36, 0.035],
        [Math.cos(a) * 0.27, 0.42, Math.sin(a) * 0.27, 0.028],
        [Math.cos(a) * 0.4, 0.03, Math.sin(a) * 0.4, 0.032],
      );
    }),
    part(PAPER, false, [0, 1.0, -0.12, 0.085], [0, 1.03, -0.12, 0.085]),
    part(PAPER, false, [0.07, 1.0, -0.12, 0.022], [0.16, 1.06, -0.12, 0.016]),
    cup(-0.22, 0.945, 0.12),
    cup(0.24, 0.945, 0.18),
    ...sits(
      {
        hat: "cloche",
        arms: [
          [
            [-0.2, 0.86, 0.2],
            [-0.04, 1.12, 0.24],
          ],
          [
            [0.2, 0.86, 0.2],
            [0.04, 1.12, 0.24],
          ],
        ],
      },
      fine,
    ).map(put(-0.85, 0.55, 2.2)),
    ...sits(
      {
        hat: "bun",
        arms: [
          [
            [-0.2, 0.84, 0.14],
            [-0.08, 0.76, 0.32],
          ],
          [
            [0.26, 0.98, 0.24],
            [0.24, 1.14, 0.48],
          ],
        ],
      },
      fine,
    ).map(put(0.95, -0.45, -1.3)),
    cup(0.37, 1.36, 0.0),
  ]);
export const five = { five_reads, five_points, five_seat, five_chair, five_tea };
