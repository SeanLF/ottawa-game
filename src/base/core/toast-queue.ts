import type { Delivery, News } from "../contracts/news.ts";
import type { Link } from "../contracts/tabs.ts";
import { reads, said } from "./chat-messages.ts";
import { EMPTY, joins, type Line, next, speaks } from "./speech-queue.ts";

export const MOST = 4;
const displays = new Set<(toast: Delivery) => void>();
export const onToast = (display: (toast: Delivery) => void): void => {
  displays.add(display);
};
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
    const toast = {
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
    };
    for (const display of displays) display(toast);
    stands = seconds() + timeout / 1000 + 1;
    turn(timeout + 1010);
    if (!id) continue;
    line = speaks(line, id, seconds() + timeout / 1000 + 1);
    tells(true);
    turn(timeout + 1010);
  }
};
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
export const onRing = (f: (id: string, on: boolean) => void): void => {
  ears.add(f);
};
export const busy = (on: boolean): void => {
  if (on === hot) return;
  hot = on;
  if (!on) turn(SETTLES);
};
export const leads = (): Link | null => {
  const to = last && performance.now() < last.until ? last.to : null;
  last = null;
  return to;
};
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
export const hold = (on: boolean): void => {
  held = on;
  if (on) return;
  turn(300);
};
