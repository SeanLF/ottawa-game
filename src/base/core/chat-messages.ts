import { z } from "zod";
import { type Link, TABS } from "../contracts/tabs.ts";
import { local } from "./translation.ts";

const MOST = 40,
  KEY = "said";
const word = z.strictObject({
  title: z.string(),
  line: z.string(),
  at: z.number(),
  to: z.strictObject({ tab: z.enum(TABS), id: z.string().optional() }).optional(),
});
export type Word = z.infer<typeof word>;
export const reads = (text: string, least = 3500): number => Math.max(least, 2200 + text.length * 70);
export const added = (all: readonly Word[], next: Word): Word[] =>
  [next, ...all.filter((w) => w.title !== next.title || w.line !== next.line)].slice(0, MOST);
const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ["day", 86_400_000],
    ["hour", 3_600_000],
    ["minute", 60_000],
  ],
  ago = local((locale) => new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" }));
export const since = (at: number, now: number): string => {
  const step = steps.find(([, ms]) => now - at >= ms);
  return step ? ago().format(-Math.floor((now - at) / step[1]), step[0]) : "now";
};

const shelf = typeof sessionStorage === "undefined" ? null : sessionStorage,
  ears = new Set<() => void>();
const kept = (): Word[] => {
  try {
    return z.array(word).parse(JSON.parse(shelf?.getItem(KEY) ?? "[]"));
  } catch {
    return [];
  }
};
let all: readonly Word[] = kept();
export const said = {
  get: (): readonly Word[] => all,
  on: (f: () => void) => {
    ears.add(f);
    return () => {
      ears.delete(f);
    };
  },
  add: (title: string, line = "", to?: Link): void => {
    all = added(all, { title, line, at: Date.now(), ...(to && { to }) });
    shelf?.setItem(KEY, JSON.stringify(all));
    ears.forEach((f) => {
      f();
    });
  },
};
