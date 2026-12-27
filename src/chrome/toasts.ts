import { Toast } from "@base-ui/react/toast";
import { EMPTY, joins, type Line, next, speaks } from "../sound/turn.ts";
import { reads, said } from "./said.ts";
import type { Link } from "./tabs.ts";

export interface News {
  title: string /** What he did for it, plainly. */;
  did?: string;
  line?: string;
  symbol?: string /** The least time it stays, in milliseconds. */;
  least?: number /** It stands out. */;
  rings?: boolean /** The id of an achievement: it comes alone and in its own time. Its sound comes from src/sound/listens.ts. */;
  feat?: string /** What it brings him. */;
  reward?: string /** The level he has reached in a skill: it comes as an achievement does, without a voice. */;
  level?: number /** How long it stays, in milliseconds. */;
  stays?: number /** Where it leads in the menu. */;
  to?: Link /** A tap brings the new version. */;
  renews?: boolean;
}
export const MOST = 4;
export const toasts = Toast.createToastManager<News>();
const SETTLES = 1500,
  BETWEEN = 0.4,
  ears = new Set<(id: string, on: boolean) => void>(),
  rings = new Map<string, News>(),
  seconds = (): number => performance.now() / 1000;
let held = false,
  hot = false,
  stands = 0,
  line: Line = EMPTY,
  timer: ReturnType<typeof setTimeout> | undefined,
  waiting: News[] = [],
  last: { to: Link; until: number } | null = null;
/** What comes alone, by its name in the line. A second level in the same skill takes the place of the first. */
const named = ({ feat, level, title }: News): string | undefined => feat ?? (level ? `level ${title}` : undefined);
const put = (news: News[]): void => {
  for (const n of news) {
    const timeout = reads(`${n.title} ${n.line ?? ""} ${n.reward ?? ""}`, n.least),
      id = named(n),
      tells = (on: boolean): void => {
        if (n.feat)
          ears.forEach((f) => {
            f(n.feat as string, on);
          });
      };
    if (n.to) last = { to: n.to, until: performance.now() + timeout };
    toasts.add({
      title: n.title,
      description: n.line,
      data: { ...n, stays: timeout },
      timeout,
      onClose: () => {
        stands = 0;
        if (id) {
          line = { ...line, until: seconds() + BETWEEN };
          tells(false);
        }
        turn(BETWEEN * 1000);
      },
    });
    stands = seconds() + timeout / 1000 + 1;
    turn(timeout + 1010);
    if (!id) continue;
    line = speaks(line, id, seconds() + timeout / 1000 + 1);
    tells(true);
    turn(timeout + 1010);
  }
};
/** The next achievement or level, when nothing is on and the one before has gone. */
const turn = (after = 0): void => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (held) return;
    if (seconds() < stands) {
      turn((stands - seconds()) * 1000 + 10);
      return;
    }
    const plain = waiting.shift();
    if (plain) {
      put([plain]);
      return;
    }
    const id = hot ? null : next(line, seconds()),
      news = id === null ? undefined : rings.get(id);
    if (id === null && line.waits.length && !held && !hot) turn((line.until - seconds()) * 1000 + 10);
    if (id === null || !news) return;
    rings.delete(id);
    put([news]);
  }, after);
};
/** Hears when the card of an achievement comes, and when it goes. */
export const onRing = (f: (id: string, on: boolean) => void): void => {
  ears.add(f);
};
/** While the police are after him or somebody shoots at him in the air, a joke only stands in his way: achievements wait until it is over. */
export const busy = (on: boolean): void => {
  if (on === hot) return;
  hot = on;
  if (!on) turn(SETTLES);
};
/** Where the news on the screen leads, for whoever opens the menu while it stands there. Once. */
export const leads = (): Link | null => {
  const to = last && performance.now() < last.until ? last.to : null;
  last = null;
  return to;
};
/** Something happened. One card stands at a time, the others wait their turn. It stays until it can be read, and is in the messages from then on. */
export const post = (news: News): void => {
  said.add(
    news.level ? `${news.title}, level ${news.level}` : news.title,
    news.level
      ? [news.line, news.reward].filter(Boolean).join(" ")
      : news.reward
        ? `${news.line ?? ""} Your reward? ${news.reward}`
        : news.line,
    news.to,
  );
  const id = named(news);
  if (id) {
    rings.set(id, news);
    line = joins(line, id, MOST);
    turn();
    return;
  }
  waiting = [...waiting, news].slice(-MOST);
  if (!held && seconds() >= stands) put(waiting.splice(0, 1));
};
/** While a menu, the map or a search is open nobody sees the street, so what is new waits. */
export const hold = (on: boolean): void => {
  held = on;
  if (on) return;
  turn(300);
};
