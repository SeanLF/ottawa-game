import { CylinderGeometry, LatheGeometry, Matrix4, Vector2 } from "three";
import { DARK, p3 } from "./shapes.ts";
import type { Builder } from "./works-tractor-block.ts";
import { LUG, STEEL_GREY, TYRE, YELLOW } from "./works-tractor-paint.ts";

type Wheel = [x: number, y: number, z: number, width: number];
export const wheelsOf: Wheel[] = [-1.12, 1.48].flatMap((z) =>
  [-1, 1].map((s): Wheel => (z < 0 ? [s * 0.85, 0.81, z, 0.46] : [s * 0.72, 0.43, z, 0.28])),
);
const turned = (b: Builder, line: number[][], colour: string, at: Matrix4, part: number) =>
  b.add(
    new LatheGeometry(
      line.map(([r, h]) => new Vector2(r, h)),
      b.fine ? 32 : 10,
    ),
    colour,
    { part, m: at },
  );
export const tyre = (b: Builder, [x, y, z, width]: Wheel, part: number) => {
  const r = y - (b.fine ? 0.05 : 0),
    half = width / 2,
    line = [
      [y * 0.58, -half * 0.8],
      [r * 0.78, -half],
      [r * 0.93, -half * 0.94],
      [r, -half * 0.66],
      [r, half * 0.66],
      [r * 0.93, half * 0.94],
      [r * 0.78, half],
      [y * 0.58, half * 0.8],
    ];
  turned(b, b.fine ? line : [line[0], line[2], line[5], line[7]], TYRE, b.at(x, y, z, 0, 0, -Math.PI / 2), part);
};
const lugs = (b: Builder, [x, y, z, width]: Wheel, part: number) => {
  const count = Math.round(y * 28);
  for (let i = 0; i < count; i += 1)
    for (const side of [-1, 1]) {
      const a = ((i + (side > 0 ? 0.3 : 0)) * Math.PI * 2) / count,
        m = b
          .at(x, y, z, a)
          .multiply(new Matrix4().makeTranslation(side * width * 0.2, y - 0.045, 0))
          .multiply(new Matrix4().makeRotationY(side * 0.62));
      b.add(new CylinderGeometry(0.62, 1, 1, 4, 1).rotateY(Math.PI / 4), LUG, {
        part,
        m: m.multiply(new Matrix4().makeScale(width * 0.36, 0.064, y * 0.11)),
      });
    }
};
export const rim = (b: Builder, [x, y, z, width]: Wheel, part: number, colour = YELLOW) => {
  const s = Math.sign(x),
    face = x + s * width * 0.4,
    r = y * 0.6,
    at = b.at(face, y, z, 0, 0, (-s * Math.PI) / 2),
    line = [
      [r * 1.02, -0.05],
      [r, 0.035],
      [r * 0.87, 0.04],
      [r * 0.76, -0.045],
      [r * 0.45, -0.035],
      [r * 0.3, 0.02],
      [0.001, 0.03],
    ];
  turned(b, b.fine ? line : [line[0], line[1], line[6]], colour, at, part);
  if (!b.fine) return;
  b.tube([p3(face, y, z), p3(face + s * 0.1, y, z)], r * 0.23, DARK, { part, sides: 14 });
  b.tube([p3(face + s * 0.1, y, z), p3(face + s * 0.13, y, z)], r * 0.11, STEEL_GREY, { part, sides: 10 });
  for (let k = 0; k < 8; k += 1) {
    const a = (k * Math.PI) / 4,
      by = y + Math.cos(a) * r * 0.37,
      bz = z + Math.sin(a) * r * 0.37;
    b.tube([p3(face, by, bz), p3(face + s * 0.055, by, bz)], y * 0.028, STEEL_GREY, { part, sides: 6 });
  }
};
export const wheels = (b: Builder) => {
  for (const [k, one] of wheelsOf.entries()) {
    tyre(b, one, k + 1);
    rim(b, one, k + 1);
    if (b.fine) lugs(b, one, k + 1);
  }
};
