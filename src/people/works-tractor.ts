import { CylinderGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { builder, DARK, KIND, p3, RUBBER } from "./shapes.ts";

const steel = "#898e8b",
  glass = "#314a52",
  white = "#efeee7",
  green = "#42724f";
const pane = { kind: KIND.glass };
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
const farm = (b: Builder) => {
  rounded(b, green, { size: [1.06, 0.8, 1.92], at: [0, 1.34, 1.16], radius: 0.15 });
  b.box(0.83, 0.56, 0.025, DARK, 0, 1.36, 2.123);
  b.box(0.95, 0.12, 0.19, DARK, 0, 0.71, 2.03);
  b.box(1.46, 0.15, 1.39, green, 0, 2.78, -0.45);
  b.box(1.24, 1.21, 1.21, glass, 0, 2.1, -0.45, pane);
  b.box(1.3, 0.32, 1.41, green, 0, 1.36, -0.45);
  for (const s of [-1, 1]) {
    b.box(0.41, 0.14, 1.35, green, s * 0.86, 1.69, -1.1);
    b.box(0.15, 0.13, 0.025, white, s * 0.31, 1.65, 2.13, { kind: KIND.lamp });
    for (const z of [-1.07, 0.17]) b.box(0.07, 1.22, 0.07, DARK, s * 0.63, 2.12, z);
    if (b.fine) b.box(0.33, 0.12, 0.53, steel, s * 0.66, 0.91, -0.22);
  }
  b.tube([p3(-0.43, 1.52, 0.55), p3(-0.43, 2.45, 0.55)], 0.071, DARK);
  b.box(0.47, 0.17, 0.49, DARK, 0, 0.58, -1.84);
};
const wheel = (b: Builder, [x, y, z]: Three, width: number, part: number) => {
  const o = { part, sides: 24 },
    s = Math.sign(x),
    out = x + (s * width) / 2;
  if (!b.fine) {
    b.add(new CylinderGeometry(y, y, width, 10), RUBBER, { part, m: b.at(x, y, z, 0, 0, Math.PI / 2) });
    b.tube([p3(x, y, z), p3(out + s * 0.023, y, z)], y * 0.56, "#d5b458", o);
    return;
  }
  b.tube([p3(x - width / 2, y, z), p3(x + width / 2, y, z)], y, RUBBER, o);
  b.tube([p3(x, y, z), p3(out + s * 0.023, y, z)], y * 0.58, "#d5b458", o);
  b.tube([p3(out, y, z), p3(out + s * 0.065, y, z)], y * 0.24, DARK, o);
  for (let i = 0; i < 16; i += 1) {
    const a = (i * Math.PI) / 8,
      radius = y * 0.988;
    b.box(width * 0.91, 0.065, 0.11, "#212326", x, y + Math.cos(a) * radius, z + Math.sin(a) * radius, {
      part,
      rx: a,
    });
  }
};
const axles = [-1.12, 1.48];
const wheels = axles.flatMap((z) => [-1, 1].map((s): Three => [s * (z < 0 ? 0.85 : 0.72), z < 0 ? 0.81 : 0.43, z]));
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
    wheels: wheels.map(([x, y, z]) => [x, y, z, y]),
  },
  draw: (b: Builder) => {
    b.box(0.71, 0.54, 3.88, DARK, 0, 0.76, 0.07);
    farm(b);
    wheels.forEach((w, k) => wheel(b, w, w[2] < 0 ? 0.46 : 0.26, k + 1));
  },
};
