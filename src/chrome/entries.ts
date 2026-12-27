import { say } from "../shell/words.ts";
import { plain } from "./finder.ts";
import { NAMES, TABS, type Tab } from "./tabs.ts";

/** A page of the menu, or one row of a page. */
export interface Entry {
  tab: Tab;
  id?: string;
  says: string;
  symbol: string /** Other words that lead here: its choices, and what it does. */;
  also?: readonly string[];
}
export const pages: Entry[] = TABS.map((tab) => ({ tab, says: NAMES[tab].says, symbol: NAMES[tab].symbol }));
const starts = (text: string, q: string): boolean => {
  const all = plain(text);
  return all.startsWith(q) || all.includes(` ${q}`);
};
/** What begins with his words, by name first and then by what it does, in English or in his language. */
export const seek = (all: readonly Entry[], text: string): Entry[] => {
  const q = plain(text);
  if (q.length < 2) return [];
  const rank = ({ says, also = [] }: Entry): number =>
    [says, say(says)].some((n) => plain(n).startsWith(q))
      ? 0
      : [says, say(says)].some((n) => starts(n, q))
        ? 1
        : also.some((n) => starts(n, q) || starts(say(n), q))
          ? 2
          : 3;
  return all
    .map((e) => ({ e, at: rank(e) }))
    .filter(({ at }) => at < 3)
    .sort((a, b) => a.at - b.at)
    .map(({ e }) => e);
};
