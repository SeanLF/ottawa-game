import { CircleGeometry, CylinderGeometry } from "three";
import { DARK, KIND, prism, RUBBER } from "./shapes.ts";
import type { Builder } from "./works-tractor-block.ts";

const glass = "#0a0f14",
  steel = "#b9bec2",
  grey = "#565a5e",
  pane = { kind: KIND.glass };
type Move = (z: number) => number;
type Wheel = [x: number, y: number, z: number, r: number];
const cab = (b: Builder, colour: string, move: Move) => {
  const line = [
    [2.23, 0.9],
    [3.8, 0.9],
    [3.76, 1.7],
    [3.68, 1.92],
    [3.45, 2.68],
    [2.23, 2.74],
  ];
  prism(
    b,
    line.map(([z, y]) => [move(z), y]),
    -1.05,
    1.05,
    colour,
  );
  b.box(1.86, 0.74, 0.03, glass, 0, 2.31, move(3.585), { ...pane, rx: -0.293 });
  for (const s of [-1, 1]) b.box(0.02, 0.62, 0.78, glass, s * 1.058, 2.19, move(2.94), pane);
  b.box(2.3, 0.42, 0.14, grey, 0, 0.72, move(3.75));
  b.box(1.3, 0.5, 0.03, grey, 0, 1.32, move(3.8));
  for (const s of [-1, 1]) b.box(0.28, 0.13, 0.03, "#efeee7", s * 0.85, 0.75, move(3.83), { kind: KIND.lamp });
};
const wheel = (b: Builder, [x, y, z, r]: Wheel, part: number) => {
  const s = Math.sign(x),
    turn = Math.PI / 2;
  b.add(new CylinderGeometry(r, r, 0.34, 10), RUBBER, { part, m: b.at(x, y, z, 0, 0, turn) });
  b.add(new CircleGeometry(r * 0.56, 6), steel, { part, m: b.at(x + s * 0.18, y, z, 0, s * turn) });
};
export const farTruck = (b: Builder, { colour, move, wheels }: { colour: string; move: Move; wheels: Wheel[] }) => {
  cab(b, colour, move);
  const front = move(3.6),
    back = wheels[wheels.length - 1][2] - 0.6;
  b.box(1.6, 0.34, front - back, DARK, 0, 0.77, (front + back) / 2);
  for (const [k, w] of wheels.entries()) wheel(b, w, k + 1);
};
