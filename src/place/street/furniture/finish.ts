import table from "./finishes.json" with { type: "json" };

export const MARKS = { steel: 2, iron: 5, paint: 8, bronze: 11, stone: 14 } as const;
export type Finish = keyof typeof MARKS;
const NEAR = 2,
  bytes = (hex: string): number[] => [1, 3, 5].map((k) => Number.parseInt(hex.slice(k, k + 2), 16)),
  rows = (["steel", "iron", "bronze", "stone"] as const).flatMap((finish) =>
    table[finish].map((hex) => ({ finish, tone: bytes(hex) })),
  );
export const finishOf = (r: number, g: number, b: number): Finish => {
  const own = [r, g, b].map((v) => Math.round(v * 255));
  return rows.find(({ tone }) => tone.every((v, k) => Math.abs(v - own[k]) <= NEAR))?.finish ?? "paint";
};
export const alphaOf = (look: number, finish: Finish = "paint"): number => (look * 16 + MARKS[finish]) / 255;
export const finished = (dye: Float32Array): Float32Array => {
  for (let k = 0; k < dye.length; k += 4)
    if (dye[k + 3] * 255 < 16) dye[k + 3] = alphaOf(0, finishOf(dye[k], dye[k + 1], dye[k + 2]));
  return dye;
};
