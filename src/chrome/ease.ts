import { z } from "zod";
import { CHOICES } from "../detail/rules.ts";
import { restoredAs } from "../core/state.ts";
import { TONGUES, words } from "../shell/words.ts";
import { WAYS } from "./hud.ts";

export const COLOURS = ["usual", "protan", "deutan", "tritan"] as const;
/** What makes the page easier to see and to press. It belongs to the person, not to the city, so it is kept apart from the world. */
export const shape = z.object({
  tongue: z.enum(TONGUES).default("en"),
  size: z.number().min(0.9).max(1.6).multipleOf(0.1).default(1.1),
  mute: z.boolean().default(false),
  loud: z.number().min(0).max(1).multipleOf(0.1).default(1),
  music: z.number().min(0).max(1).multipleOf(0.1).default(0.5),
  voices: z.number().min(0).max(1).multipleOf(0.1).default(1),
  detail: z.enum(CHOICES).default("automatic"),
  contrast: z.enum(["usual", "more"]).default("usual"),
  colours: z.enum(COLOURS).default("usual"),
  /** Health, money and what he holds. */
  status: z.enum(WAYS).default("needed"),
  chart: z.enum(["always", "never"]).default("always"),
  radio: z.enum(WAYS).default("needed"),
  stats: z.enum(["off", "small", "large"]).default("off"),
});
export type Ease = z.infer<typeof shape>;
/** What an eye with one weak kind of cone makes of linear light: Machado, Oliveira and Fernandes, 2009, at full strength. */
export const seen: Record<Exclude<Ease["colours"], "usual">, readonly number[]> = {
  protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};
/** Where the difference such an eye loses goes: into the channels it still tells apart (Fidaner, Lin and Ozguven, 2005). */
const red = [0, 0, 0, 0.7, 1, 0, 0.7, 0, 1],
  moved: typeof seen = { protan: red, deutan: red, tritan: [1, 0.7, 0, 0, 0, 0, 0, 0.7, 1] };
/** Three rows to add to a colour, so that what looked the same looks different. Nothing for usual eyes, and grey stays grey. */
export const shift = (colours: Ease["colours"]): number[] =>
  colours === "usual"
    ? Array.from({ length: 9 }, () => 0)
    : Array.from({ length: 9 }, (_, n) => {
        const row = Math.floor(n / 3),
          column = n % 3;
        return [0, 1, 2].reduce(
          (sum, k) => sum + moved[colours][row * 3 + k] * (Number(k === column) - seen[colours][k * 3 + column]),
          0,
        );
      });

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
        /** They had a place of their own before they were a setting. */ stats: localStorage.getItem("stats") ?? "off",
        ...saved(),
      })
    : shape.parse({});
let now = first();
/** A phone lies closer to the eye than a desk or a tablet, and has less room. */
const PHONE = 0.9,
  phone = (): boolean =>
    matchMedia("(hover: none) and (max-width: 500px), (hover: none) and (max-height: 500px)").matches;
const wear = (): void => {
  if (page) {
    page.style.fontSize = `${now.size * (phone() ? PHONE : 1) * 100}%`;
    page.dataset.contrast = now.contrast;
    page.dataset.colours = now.colours;
    void words.speak(now.tongue);
  }
};
wear();
export const ease = {
  get: (): Ease => now,
  /** Whether somebody has chosen before; the first start asks only then. */
  chosen: (): boolean => silent || "size" in saved(),
  /** The language alone, before anything else was asked. */
  wear: (more: Pick<Ease, "tongue">): void => {
    now = { ...now, ...more };
    if (!silent) localStorage.setItem(KEY, JSON.stringify({ ...saved(), ...more }));
    wear();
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
    wear();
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
