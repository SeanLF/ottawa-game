import type { BufferGeometry } from "three";
import { block, CLOTH, GLOW, joined, plate, sheet, WOOD } from "./forms.ts";

interface Coat {
  wall: string;
  trim: string;
  roof: string;
  shade: string;
}
const EAVES = 2.7,
  PEAK = 4.25,
  OAK = "#b98d5e",
  WARM = "#f0d6a6";
const hut = (wide: number, deep: number, { wall, trim, roof, shade }: Coat): BufferGeometry => {
  const half = wide / 2,
    hatch = half - 0.75,
    LOW = 1.05,
    TOP = 2.2,
    slope = Math.atan2(PEAK - EAVES, half),
    long = Math.hypot(half, PEAK - EAVES) + 0.45,
    lies = (s: number) =>
      block(
        [long, 0.09, deep + 0.7],
        [s * ((Math.cos(slope) * long) / 2 - 0.02), PEAK + 0.06 - (Math.sin(slope) * long) / 2, -deep / 2 + 0.05],
        roof,
        0,
        [0, 0, -s * slope],
      );
  return joined([
    block([0.14, EAVES + 0.3, deep], [-half + 0.07, (EAVES - 0.3) / 2, -deep / 2], wall, WOOD),
    block([0.14, EAVES + 0.3, deep], [half - 0.07, (EAVES - 0.3) / 2, -deep / 2], wall, WOOD),
    sheet(
      [
        [-half, -0.3],
        [half, -0.3],
        [half, EAVES],
        [0, PEAK],
        [-half, EAVES],
      ],
      0.14,
      -deep + 0.14,
      wall,
      WOOD,
    ),
    sheet(
      [
        [-half, -0.3],
        [half, -0.3],
        [half, EAVES],
        [0, PEAK],
        [-half, EAVES],
      ],
      0.14,
      0,
      wall,
      WOOD,
      [
        [-hatch, LOW],
        [-hatch, TOP],
        [hatch, TOP],
        [hatch, LOW],
      ],
    ),
    block([wide - 0.3, 0.05, 1.7], [0, 0.6, -1], OAK, WOOD),
    block([wide - 0.3, 1.9, 0.05], [0, 1.6, -1.85], WARM, GLOW),
    block([wide - 0.3, 0.05, 1.7], [0, 2.45, -1], WARM),
    ...[1.45, 1.8].map((y) => block([hatch * 1.8, 0.04, 0.3], [0, y, -1.68], OAK, WOOD)),
    ...Array.from({ length: 9 }, (_, k) =>
      block(
        [0.16, 0.14 + (k % 3) * 0.04, 0.16],
        [(k - 4) * hatch * 0.19, (k % 2 ? 1.47 : 1.82) + 0.08, -1.66],
        ["#d9b36c", "#8c5a33", "#c4553f"][k % 3],
      ),
    ),
    block([hatch * 2 + 0.3, 0.07, 0.5], [0, LOW, 0.12], OAK, WOOD),
    ...[-1, 1].map((s) => block([0.12, TOP - LOW + 0.1, 0.1], [s * (hatch + 0.05), (LOW + TOP) / 2, 0.03], trim, WOOD)),
    block([hatch * 2 + 0.3, 0.12, 0.1], [0, TOP + 0.05, 0.03], trim, WOOD),
    block([hatch * 2 + 0.7, 0.05, 1.35], [0, 2.3, 0.66], shade, CLOTH, [0.2, 0, 0]),
    block([hatch * 2 + 0.7, 0.2, 0.03], [0, 2.08, 1.31], shade, CLOTH),
    lies(-1),
    lies(1),
    block([0.2, 0.12, deep + 0.72], [0, PEAK + 0.1, -deep / 2 + 0.05], roof),
  ]);
};
const NAME = 5.12,
  STONE = "#a7a294",
  EDGE = "#8f8a7d",
  BOARD = "#c7a777";
const stone_front = (): BufferGeometry => {
  const upper = [-5.6, -3.36, -1.12, 1.12, 3.36, 5.6],
    lower = [-4.7, -1.6, 1.6, 4.7],
    hole = (x: number, half: number, low: number, top: number) =>
      [
        [x - half, low],
        [x - half, top],
        [x + half, top],
        [x + half, low],
      ] as const,
    holes = [...upper.map((x) => hole(x, 0.55, 4.95, 6.95)), ...lower.map((x) => hole(x, 1.05, 0.1, 3.1))];
  return joined([
    sheet(
      [
        [-6.7, -0.8],
        [6.7, -0.8],
        [6.7, 7.9],
        [-6.7, 7.9],
      ],
      0.6,
      0,
      STONE,
      0,
      ...holes,
    ),
    ...upper.flatMap((x) => [
      block([1.12, 2.02, 0.05], [x, 5.95, -0.22], BOARD, WOOD),
      block([1.5, 0.3, 0.12], [x, 7.12, 0.03], EDGE),
      block([1.4, 0.14, 0.2], [x, 4.87, 0.05], EDGE),
    ]),
    ...lower.flatMap((x) => [
      ...[-0.7, 0, 0.7].map((q, k) => block([0.68, 3.02, 0.05], [x + q, 1.6, -0.2 - (k % 2) * 0.01], BOARD, WOOD)),
      block([2.5, 0.32, 0.12], [x, 3.28, 0.03], EDGE),
    ]),
    block([13.4, 0.22, 0.16], [0, 4.1, 0.05], EDGE),
    block([13.4, 0.45, 0.5], [0, 7.95, 0.05], "#6d5f4f"),
    block([13.4, 0.5, 0.1], [0, 0.0, 0.04], EDGE),
    block([10.5, 6.9, 9.2], [-1.45, 2.75, -5.2], "#b9ab92"),
    block([10.5, 0.08, 9.2], [-1.45, 6.24, -5.2], "#cfc5b2"),
  ]);
};
export const huts = {
  hut_red: () => hut(5, 5, { wall: "#a8322c", trim: "#f0e6d2", roof: "#8f2420", shade: "#c23a31" }),
  hut_blue: () => hut(4.6, 5, { wall: "#e79ab0", trim: "#f4efe6", roof: "#2f62b5", shade: "#3f78cc" }),
  hut_name: () => plate(2.6, 2.6 / NAME, "#f6eeda"),
  stone_front,
};
