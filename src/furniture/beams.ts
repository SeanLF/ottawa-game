import { BoxGeometry, type BufferGeometry, Quaternion, Vector3 } from "three";
import { block, disc, joined, PAINT, painted, WOOD } from "./forms.ts";

type Spot = readonly [x: number, y: number, z: number];
const UP = new Vector3(0, 1, 0);
/** A square beam from one point to another. */
const beam = (from: Spot, to: Spot, thick: number, code: string, look = PAINT): BufferGeometry => {
  const a = new Vector3(...from),
    b = new Vector3(...to),
    way = b.clone().sub(a),
    mid = a.clone().add(b).multiplyScalar(0.5);
  return painted(
    new BoxGeometry(thick, way.length(), thick)
      .applyQuaternion(new Quaternion().setFromUnitVectors(UP, way.normalize()))
      .translate(mid.x, mid.y, mid.z),
    code,
    look,
  );
};
const BRONZE = "#6f7874",
  DARK = "#626b68",
  RED = "#8f3329",
  DEEP = "#7c2b24",
  PAVED = "#b3a894";
/** Eight beams on one another, 40 feet high, that lean over to one side. */
const EIGHT: readonly (readonly [Spot, Spot])[] = [
  [
    [0, -0.3, 0],
    [0, 2.95, 0],
  ],
  [
    [0.42, 2.6, -0.5],
    [1.15, -0.3, -0.9],
  ],
  [
    [-3, 2.35, 1.5],
    [0.25, 2.85, 0.35],
  ],
  [
    [0.55, 2.2, -0.25],
    [-1.95, 5.75, -0.35],
  ],
  [
    [-1.5, 6.05, -0.4],
    [-1.45, 6.3, 1.75],
  ],
  [
    [-1.75, 5.55, -0.1],
    [-4.95, 7.6, 0.1],
  ],
  [
    [-4.3, 8.15, 0.55],
    [-6.05, 6.45, 1.15],
  ],
  [
    [-4.75, 7.75, -0.45],
    [-2.35, 12.05, -1],
  ],
];
const conjunction = (): BufferGeometry => joined(EIGHT.map(([a, b], k) => beam(a, b, 0.6, k % 2 ? DARK : BRONZE)));
const PLANKS = 54,
  LONG = 2.9,
  ACROSS = 3,
  FOOT = 0.28;
/** Planks that turn about a level axis, one and a half half-turns from the first to the last. */
const twist = (fine: boolean): BufferGeometry => {
  const middle = FOOT + ACROSS / 2,
    along = (part: number) => LONG * (0.5 - part);
  return joined([
    disc(2.3, 0.03, PAVED, fine),
    ...[0, 2 / 3].map((part) => block([0.16, FOOT + 0.2, 0.16], [along(part), (FOOT + 0.2) / 2, 0], RED)),
    ...Array.from({ length: PLANKS }, (_, k) => {
      const part = k / (PLANKS - 1);
      return painted(
        new BoxGeometry((LONG / PLANKS) * 1.25, ACROSS, 0.16)
          .rotateX(-part * 1.5 * Math.PI)
          .translate(along(part), middle, 0),
        k % 2 ? DEEP : RED,
        WOOD,
      );
    }),
  ]);
};
export const beams = { conjunction, twist };
