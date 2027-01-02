import { happen } from "../../base/core/happens.ts";
import { note } from "../../base/core/view.ts";
import { solemn } from "../emotes/answers.ts";
import { tricks } from "./index.ts";
import { bill, lineOf, type Trick, worth } from "./rules.ts";
import { watchers } from "./watchers.ts";

const SAYS = 1900;
export const deeds = {
  landed: (row: Trick, t: number): void => {
    const much = worth(row, t);
    if (solemn() || !much) return;
    const { combo, pays } = tricks.counts(row, much),
      says = lineOf(combo, pays);
    happen("trick", row.id, pays);
    if (!says) return;
    note({ symbol: "", says }, SAYS);
    watchers.sees(true, combo.ids.length);
  },
  missed: (): void => {
    tricks.misses();
    happen("hurt", "spill", bill);
    if (solemn()) return;
    happen("trick", "missed", 1);
    watchers.sees(false, 1);
  },
};
