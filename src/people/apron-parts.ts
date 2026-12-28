import { CylinderGeometry, ExtrudeGeometry, Matrix4, Shape, TorusGeometry, Vector2 } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { AMBER, BLACK, LENS, RED, STEEL } from "./apron-paint.ts";
import { KIND, p3 } from "./shapes.ts";
import type { Builder } from "./works-tractor-block.ts";
import { rim, tyre } from "./works-tractor-wheels.ts";

export type Three = [number, number, number];
export type Line = [z: number, y: number][];
export type Wheel = [x: number, y: number, z: number, r: number];
export interface Make {
  row: { id: string; front: number; rear: number; tall: number; wide: number; wheels: Wheel[] };
  draw: (b: Builder) => void;
}
export const soft = (b: Builder, size: Three, colour: string, at: Three, { round = 0.04, tilt = 0 } = {}) =>
  b.add(new RoundedBoxGeometry(...size, b.fine ? 2 : 1, round), colour, { m: b.at(...at, tilt) });
export const slab = (b: Builder, line: Line, [from, to]: [number, number], colour: string, bevel = 0.035) => {
  const shape = new Shape(line.map(([z, y]) => new Vector2(z, y))),
    g = new ExtrudeGeometry(shape, {
      depth: to - from - 2 * bevel,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelSegments: b.fine ? 2 : 1,
    });
  b.add(g, colour, {
    m: new Matrix4().makeBasis(p3(0, 0, 1), p3(0, 1, 0), p3(1, 0, 0)).setPosition(from + bevel, 0, 0),
  });
};
export const guard = (b: Builder, [x, z, r]: Three, width: number, colour: string) => {
  const steps = b.fine ? 8 : 4,
    arc = (radius: number): Line =>
      Array.from({ length: steps + 1 }, (_, k): [number, number] => {
        const a = Math.PI * (0.08 + (0.84 * k) / steps);
        return [z + Math.cos(a) * radius, r + Math.sin(a) * radius];
      });
  slab(b, [...arc(r + 0.13), ...arc(r + 0.06).reverse()], [x - width / 2, x + width / 2], colour, 0.015);
};
export const roll = (b: Builder, wheels: Wheel[], width: number, hub: string) =>
  wheels.forEach(([x, y, z], k) => {
    tyre(b, [x, y, z, width], k + 1);
    rim(b, [x, y, z, width], k + 1, hub);
  });
export const lamps = (b: Builder, x: number, y: number, [front, rear]: [number, number]) => {
  for (const s of [-1, 1]) {
    b.add(new CylinderGeometry(0.075, 0.075, 0.05, b.fine ? 12 : 6), LENS, {
      kind: KIND.lamp,
      m: b.at(s * x, y, front, Math.PI / 2),
    });
    b.box(0.12, 0.09, 0.04, RED, s * x, y, rear, { kind: KIND.brake });
  }
};
export const beacon = (b: Builder, x: number, y: number, z: number) => {
  b.add(new CylinderGeometry(0.07, 0.08, 0.04, b.fine ? 12 : 6), BLACK, { m: b.at(x, y, z) });
  b.add(new CylinderGeometry(0.045, 0.06, 0.1, b.fine ? 12 : 6), AMBER, { kind: KIND.lamp, m: b.at(x, y + 0.07, z) });
};
export const helm = (b: Builder, x: number, y: number, z: number) => {
  b.add(new TorusGeometry(0.17, 0.022, b.fine ? 8 : 4, b.fine ? 20 : 8), BLACK, { m: b.at(x, y, z, -0.9) });
  b.tube([p3(x, y, z), p3(x, y - 0.3, z + 0.22)], 0.025, STEEL);
  for (const a of [0, 2.1, 4.2])
    b.tube([p3(x, y, z), p3(x + Math.sin(a) * 0.17, y + Math.cos(a) * 0.11, z - Math.cos(a) * 0.13)], 0.012, BLACK);
};
export const seat = (b: Builder, [x, y, z]: Three, colour: string) => {
  soft(b, [0.46, 0.12, 0.44], colour, [x, y, z], { round: 0.05 });
  soft(b, [0.46, 0.46, 0.1], colour, [x, y + 0.29, z - 0.24], { round: 0.045, tilt: -0.12 });
};
