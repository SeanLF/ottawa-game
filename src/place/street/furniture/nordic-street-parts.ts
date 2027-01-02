import { type BufferGeometry, LatheGeometry, Vector2 } from "three";
import { join as joined } from "../../../base/drawing/shape.ts";
import { block, GLOW, limb, PAINT, painted } from "./shape-primitives.ts";

export type Point = readonly [number, number];
export type Bead = readonly [number, number, number, number];
export const GREEN = "#1a3028",
  GALV = "#8d9496",
  ASH = "#c69a62",
  PALE = "#d9b988",
  OAK = "#a9823f",
  BLUE = "#1d3f63",
  RED = "#a8322a",
  IRON = "#23282b",
  SPLINT = "#cda873",
  DARK = "#1a1c1c";
export const sidesOf = (many: number, fine: boolean): number =>
  fine ? many : Math.max(4, Math.min(8, Math.round(many * 0.25)));
export const turned = (profile: readonly Point[], sides: number, code: string, look = PAINT): BufferGeometry =>
  painted(
    new LatheGeometry(
      profile.map(([r, y]) => new Vector2(r, y)),
      sides,
    ),
    code,
    look,
  );
export const bead = (list: readonly Bead[], code: string, fine: boolean, sides: number, look = PAINT): BufferGeometry =>
  limb(list, code, fine, look, sides);
export const box = (
  [wide, high, deep]: readonly [number, number, number],
  [x, y, z]: readonly [number, number, number],
  code: string,
  look = PAINT,
  tip = 0,
): BufferGeometry => block([wide, high, deep], [x, y, z], code, look, [tip, 0, 0]);
export const grounded = (g: BufferGeometry): BufferGeometry => {
  g.computeBoundingBox();
  return g.translate(0, -(g.boundingBox?.min.y ?? 0), 0);
};

const BRASS = "#a58440",
  OXIDE = "#742a20",
  MILK = "#bdbbb5";
const FOOT: readonly Point[] = [
  [0.216, 0],
  [0.216, 0.05],
  [0.206, 0.06],
  [0.206, 0.1],
  [0.19, 0.118],
  [0.196, 0.2],
  [0.198, 0.3],
  [0.184, 0.4],
  [0.152, 0.48],
  [0.128, 0.53],
  [0.12, 0.56],
  [0.13, 0.57],
  [0.13, 0.6],
  [0.118, 0.61],
  [0.104, 0.65],
  [0.108, 0.66],
  [0.108, 0.69],
  [0.086, 0.71],
];
const CAP: readonly Point[] = [
  [0.25, 0],
  [0.243, 0.05],
  [0.208, 0.11],
  [0.145, 0.165],
  [0.08, 0.205],
  [0.05, 0.25],
];
const JOINT: readonly Point[] = [
  [0.05, 0.244],
  [0.054, 0.25],
  [0.054, 0.262],
  [0.04, 0.27],
  [0.03, 0.275],
  [0.028, 0.3],
  [0.014, 0.306],
];
const LENS: readonly Point[] = [
  [0.0005, 0],
  [0.07, 0.001],
  [0.1, 0.004],
];
const FOOT_PLAIN: readonly Point[] = [FOOT[0], FOOT[9], FOOT[17]],
  CAP_PLAIN: readonly Point[] = [CAP[0], CAP[5]],
  JOINT_PLAIN: readonly Point[] = [JOINT[0], JOINT[6]],
  LENS_PLAIN: readonly Point[] = [LENS[0], LENS[2]];
const shaft = (fine: boolean): BufferGeometry[] => [
  turned(fine ? FOOT : FOOT_PLAIN, fine ? 10 : 5, GREEN),
  turned(
    fine
      ? [
          [0.077, 0.7],
          [0.07, 1.5],
          [0.056, 2.72],
        ]
      : [
          [0.077, 0.7],
          [0.056, 2.72],
        ],
    fine ? 10 : 5,
    GREEN,
  ),
  turned(
    fine
      ? [
          [0.074, 0.8],
          [0.0805, 0.805],
          [0.0805, 0.855],
          [0.073, 0.86],
        ]
      : [
          [0.074, 0.8],
          [0.073, 0.86],
        ],
    fine ? 8 : 4,
    OXIDE,
  ),
  turned(
    fine
      ? [
          [0.071, 1.22],
          [0.0795, 1.224],
          [0.0795, 1.416],
          [0.07, 1.42],
        ]
      : [
          [0.071, 1.22],
          [0.07, 1.42],
        ],
    fine ? 8 : 4,
    GREEN,
  ),
  turned(
    fine
      ? [
          [0.055, 2.68],
          [0.068, 2.69],
          [0.07, 2.71],
          [0.07, 2.75],
          [0.06, 2.77],
          [0.046, 2.8],
          [0.03, 2.83],
          [0.0005, 2.835],
        ]
      : [
          [0.055, 2.68],
          [0.07, 2.71],
          [0.046, 2.8],
          [0.0005, 2.835],
        ],
    fine ? 10 : 5,
    GREEN,
  ),
];
const lampEnd = (x: number, fine: boolean): BufferGeometry[] => [
  turned(fine ? JOINT : JOINT_PLAIN, fine ? 7 : 4, BRASS).translate(x, 2.78, 0),
  turned(fine ? CAP : CAP_PLAIN, fine ? 10 : 5, OXIDE).translate(x, 2.78, 0),
  turned(fine ? LENS : LENS_PLAIN, fine ? 10 : 5, MILK, GLOW).translate(x, 2.915, 0),
];
const lampArm = (x: number, fine: boolean): BufferGeometry => {
  const turn = x < 0 ? -1 : 1,
    at = fine
      ? [
          [0, 2.76, 0, 0.026],
          [0.06, 3.26, 0, 0.022],
          [0.42, 3.5, 0, 0.018],
          [0.6, 3.4, 0, 0.016],
          [0.7, 3.07, 0, 0.0135],
        ]
      : [
          [0, 2.76, 0, 0.026],
          [0.42, 3.5, 0, 0.018],
          [0.7, 3.07, 0, 0.0135],
        ];
  return bead(
    at.map(([px, y, z, r]) => [px * turn, y, z, r] as const),
    GREEN,
    fine,
    5,
  );
};
export const market = (arms: 1 | 2, fine: boolean): BufferGeometry =>
  grounded(
    joined([
      ...shaft(fine),
      ...lampEnd(0.7, fine),
      lampArm(0.7, fine),
      ...(arms === 2 ? [...lampEnd(-0.7, fine), lampArm(-0.7, fine)] : []),
    ]),
  );
