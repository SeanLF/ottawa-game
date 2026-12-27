import { z } from "zod";
import rows from "./strikes.json" with { type: "json" };

const share = z.number().min(0).max(1),
  tone = z.tuple([share, share, share]),
  many = z.int().min(0).max(24);
/** What flies off when something is hit, by what it is made of: chips, dust and sparks in pieces, the mark that stays in metres across. */
const strike = z.strictObject({
  tone,
  chips: many,
  dust: many,
  sparks: many,
  mark: z.number().min(0).max(0.4),
  shade: tone,
});
export const strikes = z
  .strictObject({
    stone: strike,
    road: strike,
    snow: strike,
    metal: strike,
    wood: strike,
    glass: strike,
    cloth: strike,
    flesh: strike,
  })
  .parse(rows);
export type Stuff = keyof typeof strikes;
