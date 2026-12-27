import { among } from "../cities/city.ts";
import { z } from "zod";
import type { Event, What } from "../core/happens.ts";
import { WHAT } from "../core/happens.ts";

const what = z.enum(Object.keys(WHAT) as [What, ...What[]]);
const when = z.strictObject({
  event: what,
  kinds: z.array(z.string().min(1)).min(1).optional(),
  count: z.number().int().positive().default(1),
  sum: z.number().positive().optional(),
  least: z.number().positive().optional(),
  different: z.number().int().min(2).optional(),
  within: z.number().positive().optional(),
  unless: z.array(what).min(1).optional(),
  months: z.array(z.number().int().min(1).max(12)).min(1).optional(),
  hours: z.tuple([z.number().min(0).max(24), z.number().min(0).max(24)]).optional(),
  /** Where it can be won. What names a phone or a pickup truck has no place in the 1890s. */
  cities: z
    .array(z.enum(["today", "solarpunk", "cyberpunk", "old"]))
    .min(1)
    .optional(),
});
export const row = z.strictObject({
  id: z.string().regex(/^[a-z-]+$/),
  group: z.enum(["Trouble", "Getting around", "Places and weather", "Accidents", "Games", "Small things"]),
  symbol: z.string().min(1),
  title: z.string().min(1).max(44),
  /** What he did for it, plainly. */ did: z.string().min(1).max(48),
  line: z.string().min(1).max(215),
  reward: z.string().min(1).max(95),
  rare: z.enum(["common", "rare", "very rare"]),
  when,
});
export type Feat = z.infer<typeof row>;
export type When = Feat["when"];
export interface Now {
  t: number;
  month: number;
  hour: number;
  city: "today" | "solarpunk" | "cyberpunk" | "old";
}
const progress = z.object({ n: z.number(), sum: z.number(), kinds: z.array(z.string()) });
export const shape = z.object({
  met: z.array(z.string()).optional(),
  won: z.record(z.string(), z.number()).default({}),
  had: z.record(z.string(), progress).default({}),
  /** Which of them he has heard as they are told now: an old one is told once more. */ told: z
    .array(z.string())
    .default([]),
});
export type Kept = z.infer<typeof shape>;
export interface Going {
  kept: Kept;
  times: Readonly<Record<string, readonly number[]>>;
}

/** Another tab may have won something in the meantime; the first time counts. */
export const both = (mine: Kept, theirs: Kept): Kept => {
  const won = { ...mine.won };
  for (const [id, at] of Object.entries(theirs.won)) won[id] = Math.min(at, won[id] ?? Infinity);
  return {
    ...(mine.met || theirs.met ? { met: [...new Set([...(mine.met ?? []), ...(theirs.met ?? [])])] } : {}),
    won,
    told: [...new Set([...mine.told, ...theirs.told])],
    had: Object.fromEntries(Object.entries(mine.had).filter(([id]) => !(id in won))),
  };
};
const during = ([from, to]: [number, number], hour: number): boolean =>
  from <= to ? hour >= from && hour < to : hour >= from || hour < to;
export const counts = (w: When, e: Event, now: Now): boolean =>
  w.event === e.what &&
  (!w.kinds || w.kinds.includes(e.kind)) &&
  e.much >= (w.least ?? 0) &&
  (!w.months || w.months.includes(now.month)) &&
  (!w.hours || during(w.hours, now.hour)) &&
  (!w.cities || among(w.cities, now.city));
/** Made for one city alone. */
const own = ({ cities }: When): boolean => cities?.length === 1;
const without = <T>(all: Readonly<Record<string, T>>, id: string): Record<string, T> =>
  Object.fromEntries(Object.entries(all).filter(([k]) => k !== id));
const NONE = { n: 0, sum: 0, kinds: [] as string[] };
/** How far he is with one that asks for more than one thing, in what is counted and how many of it. What must happen within a short time says nothing. */
export const far = ({ id, when: w }: Feat, { had }: Kept): { have: number; of: number; metres: boolean } | null => {
  if (w.within !== undefined) return null;
  const { n, sum, kinds } = had[id] ?? NONE;
  return w.different
    ? { have: kinds.length, of: w.different, metres: false }
    : w.sum
      ? { have: Math.floor(sum), of: w.sum, metres: true }
      : w.count > 1
        ? { have: n, of: w.count, metres: false }
        : null;
};
export const raise = (
  feats: readonly Feat[],
  going: Going,
  e: Event,
  now: Now,
  at: number,
): { going: Going; won: Feat[] } => {
  let {
    kept: { won, had, told },
    times,
  } = going;
  const fresh: Feat[] = [];
  for (const f of feats) {
    const { id, when: w } = f;
    if ((id in won && told.includes(id)) || (!own(w) && fresh.some((f) => own(f.when) && f.when.event === w.event)))
      continue;
    if (w.unless?.includes(e.what)) {
      if (id in had) had = without(had, id);
      if (id in times) times = without(times, id);
      continue;
    }
    if (!counts(w, e, now)) continue;
    const was = had[id] ?? NONE,
      lately = w.within === undefined ? [] : [...(times[id] ?? []).filter((t) => now.t - t < (w.within ?? 0)), now.t];
    const next = {
      n: was.n + 1,
      sum: was.sum + e.much,
      kinds: was.kinds.includes(e.kind) ? was.kinds : [...was.kinds, e.kind],
    };
    if (
      (w.within === undefined ? next.n : lately.length) >= w.count &&
      next.sum >= (w.sum ?? 0) &&
      next.kinds.length >= (w.different ?? 0)
    ) {
      fresh.push(f);
      won = { ...won, [id]: won[id] ?? at };
      told = [...told, id];
      had = without(had, id);
      times = without(times, id);
    } else {
      had = { ...had, [id]: next };
      if (w.within !== undefined) times = { ...times, [id]: lately };
    }
  }
  return { going: { kept: { ...going.kept, won, had, told }, times }, won: fresh };
};
