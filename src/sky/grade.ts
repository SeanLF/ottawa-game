import type { Light, Rgb } from "./light";
import rows from "./grade.json" with { type: "json" };

export interface Grade {
  fill: number;
  sun: number;
  warm: Rgb;
  exposure: number;
  ao: number;
}
const ROWS = rows as unknown as Record<string, Grade>;
export const rowOf = (name: string | null): Grade => (name && Object.hasOwn(ROWS, name) ? ROWS[name] : ROWS.none);
export const gradeNow = (): Grade =>
  rowOf(typeof location === "undefined" ? null : new URLSearchParams(location.search).get("light"));
export const graded = (l: Light, g: Grade): Light => ({
  ...l,
  sky: l.sky.map((v) => v * g.fill) as Rgb,
  ground: l.ground.map((v) => v * g.fill) as Rgb,
  sun: l.sun.map((v, k) => v * g.warm[k] * g.sun) as Rgb,
  exposure: l.exposure * g.exposure,
});
