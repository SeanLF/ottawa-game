import { Color } from "three";
import { told } from "../houses/known.ts";
import { teachersOf } from "../houses/learn.ts";
import type { Row } from "../houses/shape.ts";

/** The walls of the photographed houses that the detailed houses learn their colour from, as lists for the shader: brick by itself, and what is pale by nature (stone, concrete, render). */
const listed = (name: string, tones: readonly string[]): string =>
  `const vec3 ${name}[${tones.length}] = vec3[](${tones
    .map(
      (t) =>
        `vec3(${new Color(t)
          .toArray()
          .map((v) => v.toFixed(4))
          .join(", ")})`,
    )
    .join(", ")});`;
export const tonesOf = (rows: readonly Row[]): { brick: string[]; pale: string[] } => {
  const all = teachersOf(rows).map(({ face }) => face.wall);
  return {
    brick: all.filter((w) => w.made === "brick").map((w) => w.tone),
    pale: all.filter((w) => w.made !== "brick").map((w) => w.tone),
  };
};
const { brick, pale } = tonesOf(told as Row[]);
export const BRICK = listed("BRICK", brick),
  PALE = listed("PALE", pale);
