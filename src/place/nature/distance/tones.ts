import { Color } from "three";
import { told } from "../../buildings/houses/known.ts";
import { teachersOf } from "../../buildings/houses/learn.ts";
import type { Row } from "../../buildings/houses/shape.ts";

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
