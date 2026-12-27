import { z } from "zod";
import { enough, oneLine, wordsOnly } from "./records.ts";

const metre = z.number().min(-32768).max(32768),
  line = (most: number) => z.string().overwrite(oneLine).trim().max(most);
/** What a visitor of the public page sends. The page writes it and functions/tell.ts reads it, so both hold the same promise about what is in it. */
export const told = z.strictObject({
  id: z.uuid(),
  text: z.string().overwrite(wordsOnly).trim().max(2000).refine(enough, "three letters or more"),
  /** For the credits, if he wants to be named. */ name: line(60),
  place: line(240),
  city: line(40),
  month: z.number().int().min(1).max(12),
  hour: z.number().min(0).max(24),
  x: metre,
  y: metre,
  link: line(600),
  /** Empty unless he ticked the box. */ details: z.string().overwrite(wordsOnly).max(3000),
});
export type Told = z.infer<typeof told>;
