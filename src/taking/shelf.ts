import { left } from "../saves/left.ts";
import { gained, opened, type Own, type Shelf } from "./garage.ts";

const KEY = "garage";
let has: Shelf = opened(localStorage.getItem(KEY));
/** The rides that are his, and the one he asked for on the wheel, until src/taking/index.ts has brought it. */
export const shelf: { asks: string | null; has: (id: string) => boolean; of: (id: string) => Own | null; gains: (got: Own) => boolean } = {
  asks: null,
  has: (id) => id in has,
  of: (id) => has[id] ?? null,
  /** Says whether it is new to him. */
  gains: (got) => {
    const next = gained(has, got);
    if (next.has === has || left.now) return false;
    has = next.has;
    try { localStorage.setItem(KEY, JSON.stringify(has)); } catch (e) { console.warn("no room for his rides", String(e)); }
    return next.first;
  },
};
