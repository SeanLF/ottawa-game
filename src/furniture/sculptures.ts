import type { BufferGeometry } from "three";
import { type Bead, block, disc, joined, limb, plate, sheet, WOOD } from "./forms.ts";

const BRONZE = "#54443a", STONE = "#a9a59b", CEDAR = "#8d8172", DUSK = "#7d766a", BLUE = "#1f6fd0", IRON = "#3b4149", RUST = "#2f3338", TIN = "#8496a6", PALE = "#9dadba", PANE = "#2c343c";
const moved = (beads: readonly Bead[], x: number, y: number, size: number, flip = 1): Bead[] => beads.map(([a, b, c, r]) => [x + a * size * flip, y + b * size, c * size, r * size]);

const dancing_bear = (fine: boolean): BufferGeometry => {
  const part = (...beads: Bead[]) => limb(beads, BRONZE, fine);
  return joined([
    disc(0.5, 0.12, STONE, fine),
    part([-0.13, 0.14, 0, 0.16], [-0.17, 0.4, 0, 0.2], [-0.1, 0.72, 0, 0.27]),
    part([-0.08, 0.68, 0, 0.29], [0, 0.95, 0, 0.37], [0.03, 1.22, 0, 0.33], [0, 1.44, 0, 0.23]),
    part([0.06, 0.74, 0, 0.27], [0.33, 0.66, 0.05, 0.21], [0.55, 0.68, 0.1, 0.17]),
    part([-0.14, 1.24, 0.04, 0.17], [-0.36, 1.13, 0.11, 0.15], [-0.47, 0.97, 0.18, 0.12]),
    part([0.18, 1.3, 0, 0.16], [0.4, 1.4, 0.04, 0.14], [0.5, 1.51, 0.07, 0.1]),
    part([0.01, 1.4, 0, 0.24], [-0.04, 1.58, 0, 0.21], [-0.14, 1.71, 0.02, 0.17], [-0.27, 1.78, 0.04, 0.11]),
    part([0.04, 1.77, 0.11, 0.05], [0.06, 1.82, 0.12, 0.045]),
    part([0.04, 1.77, -0.11, 0.05], [0.06, 1.82, -0.12, 0.045]),
  ]);
};
const DRUMS = 7, FOOT = 0.58, TOP = 9.75;
const wing = (s: number): BufferGeometry[] => [0, 1, 2].map((k) => sheet(([[0.2, 7.0 + k * 0.42], [2.05 - k * 0.12, 8.32 + k * 0.42], [1.92 - k * 0.1, 8.72 + k * 0.42], [0.2, 7.42 + k * 0.42]] as const).map(([x, y]) => [s * x, y] as const), 0.08, 0.16 + (k % 2) * 0.02, k % 2 ? DUSK : CEDAR, WOOD));
const totem = (fine: boolean): BufferGeometry => joined([
  block([1.5, 0.16, 1.5], [0, 0.08, 0], STONE),
  block([0.98, 0.42, 0.98], [0, 0.37, 0], DUSK, WOOD),
  ...Array.from({ length: DRUMS }, (_, k): BufferGeometry => { const high = (TOP - FOOT) / DRUMS, low = FOOT + k * high, r = 0.43 - k * 0.016; return limb([[0, low + 0.2, 0, r - 0.02], [0, low + high * 0.5, 0, r], [0, low + high - 0.16, 0, r - 0.03]], k % 2 ? DUSK : CEDAR, fine, WOOD); }),
  limb([[0, FOOT, 0, 0.33], [0, TOP - 0.3, 0, 0.27]], DUSK, fine, WOOD),
  ...wing(-1), ...wing(1),
]);
const person = (x: number, y: number, size: number, code: string, fine: boolean): BufferGeometry[] => [
  ...[-0.09, 0.09].map((z): Bead[] => [[0, 0.06, z, 0.075], [0, 0.45, z, 0.075], [0, 0.82, z, 0.1]]),
  [[0, 0.8, 0, 0.16], [0, 1.08, 0, 0.17], [0, 1.32, 0, 0.17], [0, 1.44, 0, 0.09]] as Bead[],
  ...[-0.23, 0.23].map((z): Bead[] => [[0, 1.36, z * 0.85, 0.065], [0.01, 1.08, z, 0.055], [0.03, 0.8, z, 0.05]]),
  [[0, 1.5, 0, 0.08], [0.01, 1.63, 0, 0.125], [0.01, 1.7, 0, 0.115]] as Bead[],
].map((beads) => limb(beads, code, fine, 0, 8)).map((g) => g.scale(size, size, size).translate(x, y, 0));
const sheep = (x: number, y: number, way: number, fine: boolean): BufferGeometry[] => [
  [[-0.36, 0.56, 0, 0.25], [0, 0.6, 0, 0.29], [0.34, 0.58, 0, 0.25]],
  [[0.45, 0.66, 0, 0.15], [0.62, 0.6, 0, 0.12], [0.76, 0.48, 0, 0.08]],
  ...[[-0.34, -0.13], [-0.34, 0.13], [0.3, -0.13], [0.3, 0.13]].map(([a, z]) => [[a, 0.45, z, 0.075], [a, 0.22, z, 0.05], [a, 0.05, z, 0.055]]),
].map((beads) => limb(moved(beads as unknown as Bead[], x, y, 1, way), BLUE, fine, 0, 9));
const shepherds = (fine: boolean): BufferGeometry => {
  const HIGH = 1.9, APART = 0.98, back = HIGH + 0.84, tall = 0.95, small = 0.82, nose = (size: number) => back + 1.64 * size;
  return joined([
    ...[-1, 1].map((s) => block([1.0, HIGH, 0.6], [s * APART, HIGH / 2, 0], "#b7b7b2")),
    ...sheep(-APART, HIGH, 1, fine), ...sheep(APART, HIGH, -1, fine),
    ...person(-APART, back, tall, BLUE, fine), ...person(APART, back, small, BLUE, fine),
    limb([[-APART + 0.12, nose(tall), 0, 0.02], [0, (nose(tall) + nose(small)) / 2, 0, 0.018], [APART - 0.1, nose(small), 0, 0.02]], BLUE, fine),
  ]);
};
const SLABS = [[-0.62, 1.98, 0.05, 0.26, 0.86, 0.16, 0.2, 0.3], [-0.3, 1.78, -0.04, 0.72, 0.24, 0.2, -0.3, 0.5], [0.05, 1.92, 0.08, 0.78, 0.2, 0.24, 0.35, -0.2], [0.02, 2.14, -0.05, 0.62, 0.18, 0.2, 0.12, 0.4], [0.4, 1.86, 0.02, 0.8, 0.22, 0.2, 0.5, -0.4], [0.66, 1.98, -0.06, 0.52, 0.24, 0.18, 0.85, 0.2], [0.3, 1.6, 0.1, 0.62, 0.2, 0.22, -0.35, 0.1], [-0.12, 1.6, 0.02, 0.4, 0.34, 0.34, 0.1, 0.7], [0.6, 1.62, 0.06, 0.4, 0.2, 0.2, -0.6, -0.3]] as const;
const samothrace = (): BufferGeometry => joined([
  block([1.5, 0.3, 1.5], [0, 0.15, 0], STONE), block([1.1, 0.07, 1.1], [0, 0.33, 0], RUST), block([0.46, 1.25, 0.46], [0, 0.98, 0], IRON),
  ...SLABS.map(([x, y, z, wide, high, deep, lean, turn], k) => block([wide, high, deep], [x, y, z], k % 2 ? IRON : RUST, 0, [turn * 0.4, turn, lean])),
]);
const angel = (fine: boolean): BufferGeometry => {
  const feathers = (s: number): Bead[] => [[s * 0.08, 1.98, -0.12, 0.07], [s * 0.28, 2.16, -0.2, 0.09], [s * 0.4, 1.86, -0.22, 0.09], [s * 0.36, 1.46, -0.2, 0.05]];
  return joined([
    block([0.6, 0.9, 0.6], [0, 0.45, 0], STONE), block([0.68, 0.08, 0.68], [0, 0.94, 0], STONE),
    ...([[[0, 1.1, 0, 0.2], [0, 1.4, 0, 0.15], [0, 1.68, 0, 0.12], [0, 1.9, 0, 0.14], [0, 2.02, 0, 0.07]], [[0, 2.1, 0.01, 0.07], [0, 2.18, 0.02, 0.09]], feathers(-1), feathers(1), [[0.12, 1.94, 0.02, 0.045], [0.22, 1.86, 0.16, 0.04], [0.12, 2.02, 0.26, 0.035]], [[-0.13, 1.93, 0.02, 0.045], [-0.17, 1.7, 0.08, 0.04], [-0.08, 1.58, 0.14, 0.035]], [[0.03, 2.13, 0.12, 0.012], [0.1, 2.08, 0.34, 0.014], [0.16, 2.04, 0.56, 0.02], [0.18, 2.03, 0.62, 0.05]]] as Bead[][]).map((beads) => limb(beads, IRON, fine)),
  ]);
};
const tin_house = (): BufferGeometry => {
  const window = (x: number, y: number): BufferGeometry[] => [block([0.92, 1.62, 0.06], [x, y, 0.26], PALE), block([0.7, 1.36, 0.06], [x, y - 0.03, 0.28], PANE), block([0.05, 1.36, 0.05], [x, y - 0.03, 0.31], PALE), block([1.1, 0.14, 0.2], [x, y + 0.88, 0.3], PALE)];
  return joined([
    block([3.6, 5.0, 0.24], [0, 6.1, 0.12], TIN), ...[-1.72, 1.72].map((x) => block([0.2, 5.0, 0.32], [x, 6.1, 0.16], PALE)), block([3.7, 0.16, 0.36], [0, 3.62, 0.18], PALE), block([3.7, 0.12, 0.34], [0, 6.02, 0.17], PALE),
    ...window(0.95, 4.86), ...window(0.95, 7.24), ...window(-0.85, 4.86),
    block([1.36, 0.16, 0.86], [-0.85, 6.24, 0.62], PALE), block([1.24, 0.6, 0.76], [-0.85, 6.6, 0.6], TIN), block([1.1, 0.95, 0.62], [-0.85, 7.36, 0.54], PANE), ...[-1.42, -0.85, -0.28].map((x) => block([0.09, 0.98, 0.1], [x, 7.36, 0.94], PALE)), block([1.4, 0.2, 0.92], [-0.85, 7.92, 0.62], PALE), block([0.9, 0.24, 0.5], [-0.85, 6.04, 0.46], TIN),
    block([3.9, 0.26, 0.62], [0, 8.66, 0.31], PALE), ...[-1.5, -0.75, 0, 0.75, 1.5].map((x) => block([0.14, 0.34, 0.4], [x, 8.4, 0.3], PALE)), sheet([[-1.1, 8.78], [1.1, 8.78], [0.72, 9.24], [0, 9.46], [-0.72, 9.24]], 0.3, 0.4, TIN),
  ]);
};
const TILT = -0.42, LOW = 1.02;
const credit_board = (): BufferGeometry => joined([block([0.09, 1.0, 0.07], [0, 0.5, -0.05], CEDAR, WOOD), block([0.78, 0.48, 0.035], [0, LOW, 0], CEDAR, WOOD, [TILT, 0, 0])]);
const credit_line = (): BufferGeometry => plate(0.7, 0.137, "#efe9da").rotateX(TILT);
export const lineAt = (k: number): [out: number, side: number, up: number] => { const down = 0.145 * (1 - k), out = 0.03; return [Math.sin(TILT) * down + Math.cos(TILT) * out, 0, LOW + Math.cos(TILT) * down - Math.sin(TILT) * out]; };
export const sculptures = { dancing_bear, totem, shepherds, samothrace, angel, tin_house, credit_board, credit_line };
