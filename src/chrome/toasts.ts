import { Toast } from "@base-ui/react/toast";
import { reads, said } from "./said.ts";
import type { Link } from "./tabs.ts";

export interface News { title: string; line?: string; symbol?: string; /** The least time it stays, in milliseconds. */ least?: number; /** An achievement stands out. Its sound comes from src/sound/listens.ts. */ rings?: boolean; /** Where it leads in the menu. */ to?: Link }
export const MOST = 4;
export const toasts = Toast.createToastManager<News>();
let held = false, waiting: News[] = [], last: { to: Link; until: number } | null = null;
const put = (news: News[]): void => {
  for (const n of news) {
    const timeout = reads(`${n.title} ${n.line ?? ""}`, n.least);
    if (n.to) last = { to: n.to, until: performance.now() + timeout };
    toasts.add({ title: n.title, description: n.line, data: n, timeout });
  }
};
/** Where the news on the screen leads, for whoever opens the menu while it stands there. Once. */
export const leads = (): Link | null => { const to = last && performance.now() < last.until ? last.to : null; last = null; return to; };
/** Something happened. It joins the others on the left, stays until it can be read, and is in the messages from then on. */
export const post = (news: News): void => {
  said.add(news.title, news.line, news.to);
  if (held) waiting = [...waiting, news].slice(-MOST); else put([news]);
};
/** While a menu, the map or a search is open nobody sees the street, so what is new waits. */
export const hold = (on: boolean): void => {
  held = on;
  if (on || !waiting.length) return;
  put(waiting);
  waiting = [];
};
