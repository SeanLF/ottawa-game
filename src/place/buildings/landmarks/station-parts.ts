import { type BufferGeometry, TorusGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { block, painted } from "../../street/furniture/shape-primitives.ts";

const STEEL = "#4a5257",
  DARK = "#1c2226",
  GLASS = "#6f97a6",
  WOOD = "#a27243",
  RED = "#c7212c",
  WHITE = "#ece7da",
  YELLOW = "#d9a728",
  CONCRETE = "#8a8780",
  GREEN = "#2e7d4b",
  BLUE = "#2a5f8a",
  TAN = "#bfa56d";
const merge = (parts: BufferGeometry[]): BufferGeometry => {
  const made = mergeGeometries(parts);
  if (!made) throw new Error("station kit parts do not merge");
  return made;
};
const glass = (): BufferGeometry => {
  const parts: BufferGeometry[] = [];
  for (const x of [-2, -2 / 3, 2 / 3, 2]) parts.push(block([0.12, 3.5, 0.28], [x, 1.75, 0], DARK));
  for (const y of [0.08, 3.42]) parts.push(block([4, 0.16, 0.34], [0, y, 0], DARK));
  for (const x of [-4 / 3, 0, 4 / 3]) {
    parts.push(block([1.1, 3.1, 0.06], [x, 1.75, 0], GLASS));
    parts.push(block([1.1, 0.08, 0.12], [x, 2.2, 0], DARK));
  }
  return merge(parts);
};
const ceiling = (): BufferGeometry => {
  const parts = [block([4, 0.14, 2.6], [0, 0, 0], WOOD)];
  for (let k = 0; k < 7; k += 1) parts.push(block([0.08, 0.1, 2.5], [-1.72 + k * 0.573, -0.08, 0], DARK));
  for (const z of [-1.28, 1.28]) parts.push(block([4, 0.2, 0.1], [0, -0.08, z], STEEL));
  return merge(parts);
};
const marker = (): BufferGeometry => painted(new TorusGeometry(0.56, 0.13, 10, 28), RED);
const band = (): BufferGeometry =>
  merge([
    block([4, 0.68, 0.14], [0, 0, 0], DARK),
    block([3.88, 0.52, 0.04], [0, 0, 0.09], WHITE),
    block([4.08, 0.08, 0.18], [0, 0.4, 0], STEEL),
    block([4.08, 0.08, 0.18], [0, -0.4, 0], STEEL),
  ]);
const gate = (): BufferGeometry => {
  const parts = [block([3.8, 0.08, 1.1], [0, 0.04, 0], CONCRETE)];
  for (const x of [-1.7, -0.6, 0.6, 1.7]) {
    parts.push(block([0.26, 1.02, 0.85], [x, 0.55, 0], STEEL));
    parts.push(block([0.22, 0.1, 0.8], [x, 1.08, 0], DARK));
    parts.push(block([0.1, 0.08, 0.1], [x, 1.15, 0.28], GREEN));
  }
  for (const [a, b] of [
    [-1.55, -0.75],
    [-0.45, 0.45],
    [0.75, 1.55],
  ]) {
    parts.push(block([b - a, 0.46, 0.05], [(a + b) / 2, 0.72, 0.18], GLASS));
    parts.push(block([b - a, 0.06, 0.08], [(a + b) / 2, 0.5, 0.18], STEEL));
  }
  return merge(parts);
};
const stairs = (): BufferGeometry => {
  const parts: BufferGeometry[] = [];
  for (let k = 0; k < 8; k += 1) {
    const high = 0.16 * (k + 1);
    parts.push(block([2.4, high, 0.28], [0, high / 2, -1.1 + k * 0.28], k % 2 ? CONCRETE : STEEL));
  }
  for (const x of [-1.22, 1.22]) parts.push(block([0.12, 0.3, 2.5], [x, 0.75, 0], DARK));
  return merge(parts);
};
const escalator = (): BufferGeometry => {
  const parts: BufferGeometry[] = [];
  for (let k = 0; k < 12; k += 1) {
    const high = 0.11 * (k + 1);
    parts.push(block([1.8, 0.06, 0.2], [0, high, -1.1 + k * 0.2], k % 2 ? STEEL : DARK));
  }
  for (const x of [-0.98, 0.98]) {
    parts.push(block([0.16, 0.9, 2.5], [x, 0.95, 0], GLASS));
    parts.push(block([0.22, 0.1, 2.6], [x, 1.42, 0], DARK));
  }
  return merge(parts);
};
const lift = (): BufferGeometry => {
  const parts = [block([2.2, 0.12, 2.2], [0, 0.06, 0], CONCRETE)];
  for (const x of [-1.05, 1.05])
    for (const z of [-1.05, 1.05]) parts.push(block([0.16, 2.9, 0.16], [x, 1.45, z], STEEL));
  for (const z of [-1.05, 1.05]) parts.push(block([2.2, 0.18, 0.18], [0, 2.9, z], STEEL));
  for (const x of [-1.05, 1.05]) parts.push(block([0.18, 0.18, 2.2], [x, 2.9, 0], STEEL));
  parts.push(block([1.6, 2.5, 0.05], [0, 1.35, -1], GLASS));
  parts.push(block([1.1, 2.2, 0.08], [0, 1.2, 1.08], STEEL));
  parts.push(block([0.04, 2.2, 0.1], [0, 1.2, 1.11], DARK));
  parts.push(block([0.2, 0.3, 0.08], [1.2, 1.3, 1.11], YELLOW));
  return merge(parts);
};
const bench = (): BufferGeometry => {
  const parts: BufferGeometry[] = [];
  for (const z of [-0.2, 0, 0.2]) parts.push(block([1.9, 0.08, 0.16], [0, 0.46, z], WOOD));
  for (const y of [0.7, 0.9]) parts.push(block([1.9, 0.12, 0.08], [0, y, -0.32], WOOD));
  for (const x of [-0.8, 0.8]) {
    parts.push(block([0.1, 0.46, 0.6], [x, 0.23, 0], STEEL));
    parts.push(block([0.1, 0.58, 0.08], [x, 0.72, -0.32], STEEL));
  }
  return merge(parts);
};
const map = (): BufferGeometry => {
  const parts = [block([2, 1.25, 0.12], [0, 1.5, 0], DARK)];
  for (const x of [-0.85, 0.85]) parts.push(block([0.1, 1.8, 0.1], [x, 0.9, 0], STEEL));
  parts.push(block([0.8, 0.56, 0.05], [-0.45, 1.55, 0.09], BLUE));
  parts.push(block([0.8, 0.46, 0.05], [0.45, 1.6, 0.09], GREEN));
  parts.push(block([0.8, 0.2, 0.05], [0.45, 1.18, 0.09], TAN));
  parts.push(block([7.2, 0.06, 0.03], [0, 1.5, 0.12], WHITE));
  parts.push(block([0.03, 0.06, 5.2], [0, 1.5, 0.12], WHITE));
  return merge(parts);
};
const racks = (): BufferGeometry => {
  const parts = [block([3.4, 0.08, 0.5], [0, 0.04, 0], CONCRETE)];
  for (const x of [-1.35, -0.45, 0.45, 1.35]) {
    parts.push(block([0.08, 0.8, 0.08], [x - 0.26, 0.44, 0], STEEL));
    parts.push(block([0.08, 0.8, 0.08], [x + 0.26, 0.44, 0], STEEL));
    parts.push(block([0.6, 0.08, 0.08], [x, 0.84, 0], STEEL));
  }
  return merge(parts);
};
export const stationShapes = (): Map<string, BufferGeometry> =>
  new Map([
    ["station_glass", glass()],
    ["station_ceiling", ceiling()],
    ["station_marker", marker()],
    ["station_band", band()],
    ["station_gate", gate()],
    ["station_stairs", stairs()],
    ["station_escalator", escalator()],
    ["station_lift", lift()],
    ["station_bench", bench()],
    ["station_map", map()],
    ["station_racks", racks()],
  ]);
