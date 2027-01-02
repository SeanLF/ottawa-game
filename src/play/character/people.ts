import { MINE } from "../../life/people/player-model.ts";
import rows from "./people.json" with { type: "json" };

export interface One {
  id: string;
  looks: string;
}
export const ones: readonly One[] = rows;
export const ids = rows.map((r) => r.id) as [string, ...string[]];
export const FIRST = MINE.person;
