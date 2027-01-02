import row from "./colour-grade.json" with { type: "json" };
import type { Light, Rgb } from "./sun-light.ts";

export interface Grade {
  fill: number;
  sun: number;
  warm: Rgb;
  exposure: number;
}
export const GRADE = row as unknown as Grade;
export const graded = (l: Light, g: Grade = GRADE): Light => ({
  ...l,
  sky: l.sky.map((v) => v * g.fill) as Rgb,
  ground: l.ground.map((v) => v * g.fill) as Rgb,
  sun: l.sun.map((v, k) => v * g.warm[k] * g.sun) as Rgb,
  exposure: l.exposure * g.exposure,
});
