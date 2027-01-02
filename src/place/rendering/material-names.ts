import rows from "./material-names.json" with { type: "json" };
import type { Name } from "./texture-sets.ts";

export type Known =
  | {
      as: "coat";
      set: Name;
      wide: number;
      bump?: number;
      hue?: number;
      gloss?: number;
      quarried?: boolean;
    }
  | { as: "stone"; dressed?: boolean }
  | { as: "sheet"; age?: number }
  | { as: "metal"; rough: number; share: number }
  | { as: "paint"; rough: number };
const table = (rows as unknown as readonly (Known & { names: string })[]).map((row) => ({
  word: new RegExp(row.names, "i"),
  row,
}));
export const sortOf = (key: string): number => table.findIndex(({ word }) => word.test(key));
export const knownOf = (key: string): Known | undefined => table[sortOf(key)]?.row;
