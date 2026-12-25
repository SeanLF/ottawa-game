import { Toast } from "@base-ui/react/toast";
import { reads, said } from "./said.ts";

export interface News { title: string; line?: string; symbol?: string; /** The least time it stays, in milliseconds. */ least?: number; /** An achievement rings. */ rings?: boolean }
export const MOST = 4;
export const toasts = Toast.createToastManager<News>();
let held = false, waiting: News[] = [];
const LOUD = 0.55, bell = typeof Audio === "undefined" ? null : new Audio("/sounds/honour-1.mp3");
if (bell) bell.preload = "none";
/** Three hand chimes that rise, over a harp. */
const ring = (): void => { if (bell) { bell.volume = LOUD; bell.currentTime = 0; bell.play().catch(() => {}); } };
const put = (news: News[]): void => {
  for (const n of news) toasts.add({ title: n.title, description: n.line, data: n, timeout: reads(`${n.title} ${n.line ?? ""}`, n.least) });
  if (news.some((n) => n.rings)) ring();
};
/** Something happened. It joins the others on the left, stays until it can be read, and is in the messages from then on. */
export const post = (news: News): void => {
  said.add(news.title, news.line);
  if (held) waiting = [...waiting, news].slice(-MOST); else put([news]);
};
/** While a menu, the map or a search is open nobody sees the street, so what is new waits. */
export const hold = (on: boolean): void => {
  held = on;
  if (on || !waiting.length) return;
  put(waiting);
  waiting = [];
};
