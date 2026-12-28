import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { builder, DARK, p3 } from "./shapes.ts";
import { bonnet } from "./works-tractor-bonnet.ts";
import { cab } from "./works-tractor-cab.ts";
import { STEEL_GREY } from "./works-tractor-paint.ts";
import { wheels, wheelsOf } from "./works-tractor-wheels.ts";

export type Builder = ReturnType<typeof builder>;
type Three = [number, number, number];
interface Rounded {
  size: Three;
  at: Three;
  radius: number;
  part?: number;
}
export const rounded = (b: Builder, color: string, { size, at, radius, ...o }: Rounded) => {
  if (b.fine) b.add(new RoundedBoxGeometry(...size, 2, radius), color, { ...o, m: b.at(...at) });
  else b.box(...size, color, ...at, o);
};
const chassis = (b: Builder) => {
  rounded(b, DARK, { size: [0.5, 0.36, 3.1], at: [0, 0.74, 0.3], radius: 0.08 });
  rounded(b, DARK, { size: [0.72, 0.56, 0.9], at: [0, 0.82, -1.0], radius: 0.14 });
  b.tube([p3(-0.62, 0.43, 1.48), p3(0.62, 0.43, 1.48)], 0.085, DARK);
  b.box(0.2, 0.3, 0.26, DARK, 0, 0.56, 1.48);
  b.tube([p3(-0.66, 0.81, -1.12), p3(0.66, 0.81, -1.12)], 0.14, DARK);
  rounded(b, DARK, { size: [0.7, 0.3, 0.2], at: [0, 0.74, 2.02], radius: 0.06 });
  for (const x of [-0.2, 0, 0.2]) if (b.fine) b.box(0.025, 0.26, 0.012, STEEL_GREY, x, 0.74, 2.124);
  rounded(b, DARK, { size: [0.34, 0.42, 0.72], at: [-0.5, 0.78, 0.2], radius: 0.1 });
};
const hitch = (b: Builder) => {
  b.box(0.16, 0.05, 0.46, DARK, 0, 0.46, -1.66);
  for (const s of [-1, 1]) {
    b.tube([p3(s * 0.3, 0.66, -1.34), p3(s * 0.42, 0.52, -1.94)], 0.04, DARK);
    if (!b.fine) continue;
    b.tube([p3(s * 0.3, 1.1, -1.5), p3(s * 0.38, 0.6, -1.74)], 0.024, STEEL_GREY);
    b.box(0.07, 0.11, 0.09, DARK, s * 0.42, 0.52, -1.95);
    b.box(0.12, 0.09, 0.42, DARK, s * 0.27, 1.1, -1.36);
  }
  if (!b.fine) return;
  b.tube([p3(0, 1.02, -1.4), p3(0, 0.86, -1.9)], 0.035, STEEL_GREY);
  b.tube([p3(0, 0.66, -1.42), p3(0, 0.66, -1.68)], 0.05, STEEL_GREY);
};
export const tractor = {
  row: {
    id: "farm-tractor",
    front: 2.14,
    rear: -2.0,
    tall: 2.86,
    wide: 2.2,
    long: 4.14,
    base: 2.6,
    paints: false,
    wheels: wheelsOf.map(([x, y, z]) => [x, y, z, y]),
  },
  draw: (b: Builder) => {
    chassis(b);
    hitch(b);
    bonnet(b);
    cab(b);
    wheels(b);
  },
};
