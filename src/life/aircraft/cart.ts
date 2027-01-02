import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { join as joined } from "../../base/drawing/shape.ts";
import { painted } from "../../place/street/furniture/forms.ts";

export type Load = "open" | "curtain";
type Three = readonly [number, number, number];
const FRAME = "#70757a",
  DECK = "#55595d",
  ROOF = "#c6c3b6",
  CURTAIN = "#8d8a74",
  TYRE = "#17181a",
  RIM = "#9a9ea2",
  CASES = ["#33404f", "#6b4a3a", "#7d8084", "#28292b", "#5a2f2c", "#3d4a39"],
  SUITCASES: readonly (readonly [Three, Three])[] = [
    [
      [0.72, 0.5, 0.34],
      [-0.86, 0.96, -0.5],
    ],
    [
      [0.55, 0.38, 0.3],
      [-0.84, 1.4, -0.52],
    ],
    [
      [0.5, 0.66, 0.28],
      [-0.18, 1.04, -0.56],
    ],
    [
      [0.8, 0.3, 0.55],
      [0.62, 0.86, -0.4],
    ],
    [
      [0.66, 0.28, 0.48],
      [0.58, 1.15, -0.38],
    ],
    [
      [0.42, 0.55, 0.26],
      [1, 0.98, 0.35],
    ],
    [
      [0.7, 0.34, 0.5],
      [-0.7, 0.88, 0.4],
    ],
    [
      [0.6, 0.45, 0.32],
      [0.18, 0.94, 0.46],
    ],
    [
      [0.46, 0.26, 0.34],
      [-0.62, 1.18, 0.38],
    ],
  ];
const soft = (size: Three, [x, y, z]: Three, code: string, round = 0.03): THREE.BufferGeometry =>
  painted(new RoundedBoxGeometry(...size, 2, round).translate(x, y, z), code);
const rod = (from: Three, to: Three, radius: number, code: string): THREE.BufferGeometry => {
  const a = new THREE.Vector3(...from),
    way = new THREE.Vector3(...to).sub(a),
    shape = new THREE.CylinderGeometry(radius, radius, way.length(), 6);
  shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()));
  return painted(shape.translate(a.x + way.x / 2, a.y + way.y / 2, a.z + way.z / 2), code);
};
const wheel = (x: number, z: number): THREE.BufferGeometry[] => [
  painted(new THREE.TorusGeometry(0.15, 0.07, 8, 16).translate(x, 0.22, z), TYRE),
  painted(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 12).rotateX(Math.PI / 2).translate(x, 0.22, z), RIM),
  rod([x, 0.22, z], [x, 0.52, z * 0.8], 0.035, FRAME),
];
const chassis = (): THREE.BufferGeometry[] => [
  soft([2.65, 0.12, 1.7], [0, 0.6, 0], DECK),
  ...[-0.95, 0.95].flatMap((x) => [-0.78, 0.78].flatMap((z) => wheel(x, z))),
  rod([1.3, 0.55, -0.4], [1.72, 0.42, 0], 0.035, FRAME),
  rod([1.3, 0.55, 0.4], [1.72, 0.42, 0], 0.035, FRAME),
  rod([-1.3, 0.55, 0], [-1.7, 0.42, 0], 0.035, FRAME),
  ...[-1.27, 1.27].flatMap((x) => [-0.8, 0.8].map((z) => rod([x, 0.6, z], [x, 1.78, z], 0.035, FRAME))),
  ...[-0.8, 0.8].map((z) => rod([-1.27, 1.78, z], [1.27, 1.78, z], 0.03, FRAME)),
  ...[-1.27, 1.27].map((x) => rod([x, 1.78, -0.8], [x, 1.78, 0.8], 0.03, FRAME)),
  soft([2.68, 0.09, 1.74], [0, 1.83, 0], ROOF, 0.044),
];
const curtains = (): THREE.BufferGeometry[] =>
  [-0.79, 0.79].flatMap((z) =>
    Array.from({ length: 10 }, (_, k) =>
      soft([0.27, 1.1, k % 2 ? 0.05 : 0.09], [-1.12 + k * 0.249, 1.23, z], CURTAIN, 0.022),
    ),
  );
const bags = (): THREE.BufferGeometry[] => [
  ...SUITCASES.map(([size, at], k) => soft(size, at, CASES[k % CASES.length], 0.08)),
  ...[-0.82, 0.82].map((z) => soft([0.22, 1.1, 0.1], [-1.14, 1.23, z], CURTAIN, 0.045)),
];
export const cart = (load: Load): THREE.BufferGeometry =>
  joined([
    ...chassis(),
    ...(load === "curtain" ? curtains() : bags()),
    ...(load === "curtain" ? [-1.25, 1.25].map((x) => soft([0.05, 1.1, 1.55], [x, 1.23, 0], CURTAIN, 0.022)) : []),
  ]);
