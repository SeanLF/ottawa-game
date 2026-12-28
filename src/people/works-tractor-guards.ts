import { ExtrudeGeometry, Matrix4, Shape, Vector2 } from "three";
import { DARK, KIND, p3 } from "./shapes.ts";
import type { Builder } from "./works-tractor-block.ts";
import { GREEN } from "./works-tractor-paint.ts";

const arc = (r: number, from: number, to: number, steps: number) =>
  Array.from({ length: steps + 1 }, (_, k) => {
    const a = ((from + ((to - from) * k) / steps) * Math.PI) / 180;
    return new Vector2(-1.12 + Math.cos(a) * r, 0.81 + Math.sin(a) * r);
  });
const guard = (b: Builder, s: number) => {
  const steps = b.fine ? 20 : 6,
    bevel = b.fine ? 0.025 : 0,
    line = new Shape([...arc(0.99, 12, 158, steps), ...arc(0.9, 12, 158, steps).reverse()]),
    wide = 0.47;
  b.add(
    new ExtrudeGeometry(line, {
      depth: wide - 2 * bevel,
      bevelEnabled: b.fine,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelSegments: 2,
    }),
    GREEN,
    {
      m: new Matrix4()
        .makeBasis(p3(0, 0, 1), p3(0, 1, 0), p3(1, 0, 0))
        .setPosition(s > 0 ? 0.62 + bevel : -1.09 + bevel, 0, 0),
    },
  );
  b.box(0.2, 0.09, 0.04, "#b92a22", s * 0.93, 1.38, -2.0, { kind: KIND.brake });
  if (b.fine) b.box(0.24, 0.13, 0.05, DARK, s * 0.93, 1.38, -1.97);
  if (b.fine) b.box(0.1, 0.07, 0.03, "#efeee7", s * 0.95, 1.73, -0.3, { kind: KIND.lamp });
};
export const guards = (b: Builder) => {
  for (const s of [-1, 1]) guard(b, s);
};
