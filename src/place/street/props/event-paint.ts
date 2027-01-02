import { variantOf, variantsOf } from "../../../base/design/festival.ts";

const painted = ["tulips", "stage"] as const;
const pigments = ["petal", "accent", "cloth"] as const;

const variants = painted.flatMap((family) => variantsOf(family).map((variant) => variantOf(family, variant)));
const white = [1, 1, 1] as const;

export const paints = [undefined, ...variants].map((piece) => pigments.map((name) => piece?.tints?.[name] ?? white));

export const paintOf = (name: string): number =>
  variants.findIndex(({ family, variant }) => name === `${family}_${variant}`) + 1;

const petals = variants.find(({ family, variant }) => family === "tulips" && variant === "red")!.tints!;
const cloth = variants.find(({ family, variant }) => family === "stage" && variant === "red")!.tints!;

export const maskOf = (shape: string, red: number, green: number, look: number): [part: number, shade: number] => {
  if (shape === "tulips_red" && look === 0 && green < red * 0.2) {
    return green < red * 0.1 ? [1, red / petals.petal[0]] : [2, red / petals.accent[0]];
  }
  if (shape === "stage_red" && look === 4 && green < red * 0.2) return [3, red / cloth.cloth[0]];
  return [0, 1];
};
