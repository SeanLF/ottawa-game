import { Shape as Outline, Path } from "three";
import { cut, outline } from "./shape-primitives.ts";

const HIGH = 2.4,
  DEEP = 0.5,
  WHITE = "#f3f2ee",
  RED = "#c4232c";
const ring = (outer: number, inner: number): Outline => {
  const own = new Outline().absarc(0, outer, outer, 0, Math.PI * 2, false);
  own.holes.push(new Path().absarc(0, outer, inner, 0, Math.PI * 2, true));
  return own;
};
const LETTERS: Record<string, Outline> = {
  letter_o: ring(HIGH / 2, 0.8),
  letter_t: outline([
    [-0.22, 0],
    [0.22, 0],
    [0.22, 1.98],
    [0.75, 1.98],
    [0.75, HIGH],
    [-0.75, HIGH],
    [-0.75, 1.98],
    [-0.22, 1.98],
  ]),
  letter_a: outline(
    [
      [-0.975, 0],
      [-0.475, 0],
      [-0.339, 0.45],
      [0.339, 0.45],
      [0.475, 0],
      [0.975, 0],
      [0.25, HIGH],
      [-0.25, HIGH],
    ],
    [
      [-0.218, 0.85],
      [0, 1.573],
      [0.218, 0.85],
    ],
  ),
  letter_w: outline([
    [-0.88, 0],
    [-0.44, 0],
    [0, 1.25],
    [0.44, 0],
    [0.88, 0],
    [1.375, HIGH],
    [0.9, HIGH],
    [0.64, 1.05],
    [0.2, HIGH],
    [-0.2, HIGH],
    [-0.64, 1.05],
    [-0.9, HIGH],
    [-1.375, HIGH],
  ]),
};
export const letters = Object.fromEntries(
  Object.entries(LETTERS).map(([name, letter]) => [
    name,
    (fine: boolean) => cut(letter, DEEP, fine ? 28 : 9, WHITE, RED),
  ]),
);
