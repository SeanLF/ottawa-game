import { useEffect, useState } from "react";
import type { Inside } from "./page";
import { stops } from "./rove.ts";

/** How the keys lead on a page: from tile to tile, by rows that steer themselves, or only up and down. */
export type Leads = "tiles" | "rows" | "scroll";
/** What a page can do at this moment, read from the page and not from a list of pages. */
export interface Can {
  stops: number;
  scrolls: boolean;
  opens: boolean;
}
export type Move = "choose" | "steer" | "change" | "open" | "scroll";
/** What the line under the menu promises: only what the keys do on this page now. */
export const promised = (leads: Leads, { stops: many, scrolls, opens }: Can): Move[] => [
  ...(leads === "rows" ? (["steer", "change"] as const) : leads === "tiles" && many > 1 ? (["choose"] as const) : []),
  ...(leads === "rows" || (leads === "tiles" && opens) ? (["open"] as const) : []),
  ...(scrolls ? (["scroll"] as const) : []),
];
const SLACK = 4,
  NONE: Can = { stops: 0, scrolls: false, opens: false };
const canOf = (all: HTMLElement): Can => {
  const list = stops(all),
    at = document.activeElement;
  return {
    stops: list.length,
    scrolls: all.scrollHeight - all.clientHeight > SLACK,
    opens: at instanceof HTMLElement && all.contains(at) && at.matches("button, a[href]"),
  };
};
export const useCan = (page: string, inside: Inside): Can => {
  const [can, set] = useState(NONE);
  useEffect(() => {
    const all = inside.current;
    if (!all) {
      set(NONE);
      return;
    }
    const look = (): void => {
      set((was) => {
        const now = canOf(all);
        return was.stops === now.stops && was.scrolls === now.scrolls && was.opens === now.opens ? was : now;
      });
    };
    const sizes = new ResizeObserver(look),
      parts = new MutationObserver(look);
    sizes.observe(all);
    parts.observe(all, { childList: true, subtree: true });
    all.addEventListener("focusin", look);
    all.addEventListener("focusout", look);
    look();
    return () => {
      sizes.disconnect();
      parts.disconnect();
      all.removeEventListener("focusin", look);
      all.removeEventListener("focusout", look);
    };
  }, [page, inside]);
  return can;
};
