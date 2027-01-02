import { TABS, type Tab } from "../../base/contracts/tabs.ts";
import { say } from "../../base/core/translation.ts";
import { plain } from "./finder.ts";
import { NAMES } from "./tabs.ts";

export interface Entry {
  tab: Tab;
  id?: string;
  says: string;
  symbol: string;
  also?: readonly string[];
}
export const pages: Entry[] = TABS.map((tab) => ({ tab, says: NAMES[tab].says, symbol: NAMES[tab].symbol }));
const starts = (text: string, q: string): boolean => {
  const all = plain(text);
  return all.startsWith(q) || all.includes(` ${q}`);
};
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
