import { Color } from "three";
import type { Row } from "../../buildings/houses/house-schema.ts";
import { teachersOf } from "../../buildings/houses/style-inference.ts";
import { told } from "../../buildings/houses/taught-houses.ts";

export type Shade = readonly [number, number, number];
const shadeOf = (tone: string): Shade => {
  const c = new Color(tone);
  return [c.r, c.g, c.b];
};
export const tonesOf = (rows: readonly Row[]): { brick: string[]; pale: string[] } => {
  const all = teachersOf(rows).map(({ face }) => face.wall);
  return {
    brick: all.filter((w) => w.made === "brick").map((w) => w.tone),
    pale: all.filter((w) => w.made !== "brick").map((w) => w.tone),
  };
};
const { brick, pale } = tonesOf(told as Row[]);
export const brickTones: readonly Shade[] = brick.map(shadeOf),
  paleTones: readonly Shade[] = pale.map(shadeOf);
