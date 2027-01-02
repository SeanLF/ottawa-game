import { type Ease, shape } from "../contracts/ease.ts";
import { restoredAs } from "./world-state-schema.ts";

const KEY = "ease",
  page = typeof document === "undefined" ? null : document.documentElement,
  silent = !page || new URLSearchParams(location.search).has("still"),
  ears = new Set<(now: Ease) => void>();
const saved = (): object => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
};
const first = (): Ease =>
  !silent
    ? restoredAs(shape, {
        tongue: page?.lang === "fr" ? "fr" : "en",
        contrast: matchMedia("(prefers-contrast: more)").matches ? "more" : "usual",
        stats: localStorage.getItem("stats") ?? "off",
        ...saved(),
      })
    : shape.parse({});
let now = first();
export const ease = {
  get: (): Ease => now,
  chosen: (): boolean => silent || "size" in saved(),
  wear: (more: Pick<Ease, "tongue">): void => {
    now = { ...now, ...more };
    if (!silent) localStorage.setItem(KEY, JSON.stringify({ ...saved(), ...more }));
    ears.forEach((f) => {
      f(now);
    });
  },
  set: (more: Partial<Ease>): void => {
    const next = shape.safeParse({ ...now, ...more });
    if (!next.success) return;
    if (next.data.loud > now.loud) next.data.mute = false;
    now = next.data;
    if (!silent) localStorage.setItem(KEY, JSON.stringify(now));
    ears.forEach((f) => {
      f(now);
    });
  },
  on: (f: (now: Ease) => void) => {
    ears.add(f);
    return () => {
      ears.delete(f);
    };
  },
};
