import { MINE } from "../people/mine.ts";
import rows from "./people.json" with { type: "json" };

/** Whom he can be. `looks` is read aloud where a picture cannot be seen. */
export interface One {
  id: string;
  looks: string;
}
export const ones: readonly One[] = rows;
export const ids = rows.map((r) => r.id) as [string, ...string[]];
/** Who he was before there was a choice, and stays until he makes one. */
export const FIRST = MINE.person;
