import { z } from "zod";
import raw from "./habits.json" with { type: "json" };
import { type Sort, SORTS } from "./nooks.ts";

export type Role = "adult" | "old" | "sporty" | "student" | "office" | "suit" | "plain" | "night" | "child";
export interface Air {
  hour: number;
  chill: number;
  rain: number;
  inside?: boolean /** The 1890s: nobody jogs, and there are no phones, paper cups or backpacks. */;
  past?: boolean /** Only habits of this kind of people. */;
  of?: string /** Only what people do who stand before a door anywhere. */;
  door?: boolean /** Habits there may be only one of, and is. */;
  had?: ReadonlySet<string>;
}
export interface Member {
  as: Role;
  side: number;
  back: number;
  act: string;
  carry: string;
  size: number;
  brolly: boolean;
  dog: boolean;
  pack?: boolean /** With headphones. */;
  ears?: boolean;
}
export interface Party {
  id: string;
  stand: boolean;
  pace: number /** Metres from the edge of the path, for those who stand. */;
  off: number /** At a place of this sort at a house front. */;
  by?: Sort /** How far from their middle they stand, when it is not close together. */;
  apart?: number;
  members: Member[];
}
const share = z.number().min(0),
  span2 = z.tuple([z.number(), z.number()]),
  ids = z.array(z.string()).min(1),
  inks = z.array(z.string().regex(/^#[0-9a-f]{6}$/)).min(1);
const table = z
  .strictObject({
    brolly: share,
    wet: share,
    later: z.strictObject({
      acts: z.record(z.string(), z.string()),
      carries: z.array(z.string()),
      rows: z.array(z.string()),
    }),
    colours: z.strictObject({
      umbrella: inks,
      bag: inks,
      pack: inks,
      cup: inks,
      phone: inks,
      leash: inks,
      husky: inks,
      shiba: inks,
      pram: inks,
      cane: inks,
      walker: inks,
      headphones: inks,
      mic: inks,
      bedroll: inks,
      cart: inks,
      cigarette: inks,
    }),
    /** Movements that not every body knows from the start, and the lesson each of them is in. */
    learnt: z.record(z.string(), z.string()),
    /** Who leans on something goes no faster than this, whatever happens. */
    slowed: z.record(z.string(), z.number().positive()),
    old: ids,
    sporty: ids,
    student: ids,
    office: ids,
    plain: ids,
    night: ids,
    rows: z.array(
      z.strictObject({
        id: z.string(),
        /** Only for this kind of people, see kinds.json. */ of: z.string().optional(),
        /** Never two of these about him at a time. */ once: z.boolean().optional(),
        /** They sit or lie at the wall of a house and not beside a path. */ wall: z.boolean().optional(),
        /** They come together at a place of this sort, see nooks.ts. */ by: z.enum(SORTS).optional(),
        /** When their hours are over they walk off. */ ends: z.boolean().optional(),
        /** What happens to them is never a joke: the law counts it as with anybody, and no achievement and no remark follows. */ quiet:
          z.boolean().optional(),
        off: span2.optional(),
        stand: z.boolean().optional(),
        apart: z.number().positive().optional(),
        out: z.boolean().optional(),
        share: share,
        pace: span2.optional(),
        hours: z.array(span2).optional(),
        chill: span2.optional(),
        rain: span2.optional(),
        who: z
          .array(
            z.strictObject({
              as: z.enum(["adult", "old", "sporty", "student", "office", "suit", "plain", "night", "child"]),
              side: z.number().optional(),
              back: z.number().optional(),
              act: z.string().optional(),
              carry: z.record(z.string(), share).optional(),
              size: span2.optional(),
              dog: z.boolean().optional(),
              /** The share of them with a backpack, and with headphones. */ pack: share.optional(),
              ears: share.optional(),
            }),
          )
          .min(1),
      }),
    ),
  })
  .parse(raw);
export type Row = (typeof table.rows)[number];
export const ROWS: readonly Row[] = table.rows,
  COLOURS = table.colours,
  LEARNT: Readonly<Record<string, string>> = table.learnt,
  SLOWED: Readonly<Record<string, number | undefined>> = table.slowed,
  ONCE: ReadonlySet<string> = new Set(ROWS.filter((r) => r.once).map((r) => r.id)),
  QUIET: ReadonlySet<string> = new Set(ROWS.filter((r) => r.quiet).map((r) => r.id));
const WET = table.wet;
const ends = new Map(ROWS.flatMap((r) => (r.ends && r.hours ? [[r.id, r.hours] as const] : []))),
  free = (r: Row): boolean => r.stand === true && !r.wall && !r.by;
/** The bar shuts, or the queue is let in no more: whoever stood there goes. */
export const over = (id: string, hour: number): boolean => {
  const hours = ends.get(id);
  return hours !== undefined && !hours.some((h) => hour >= h[0] && hour <= h[1]);
};
/** The kinds of people who also stand before doors anywhere, and not only at places of their own. */
export const DOORED: ReadonlySet<string> = new Set(ROWS.flatMap((r) => (r.of && free(r) ? [r.of] : [])));
const within = (v: number, range?: number[]): boolean => !range || (v >= range[0] && v <= range[1]),
  pick = <T>(list: readonly T[], share: (t: T) => number, at: number): T => {
    let left = at * list.reduce((a, t) => a + share(t), 0);
    return list.find((t) => (left -= share(t)) < 0) ?? list[list.length - 1];
  },
  span = ([a, b]: number[], t: number): number => a + (b - a) * t;
export const fits = (row: Row, { hour, chill, rain, inside, of, past, door }: Air): boolean =>
  row.of === of &&
  !(door && !free(row)) &&
  !(past && table.later.rows.includes(row.id)) &&
  !(inside && row.out) &&
  (!row.hours || row.hours.some((h) => within(hour, h))) &&
  within(chill, row.chill) &&
  within(rain, row.rain);
/** The same person without what came after the 1890s. */
export const dated = (m: Member): Member => ({
  ...m,
  act: (table.later.acts as Record<string, string>)[m.act] ?? m.act,
  carry: table.later.carries.includes(m.carry) ? "" : m.carry,
  pack: false,
  ears: false,
});
export const party = (stand: boolean, air: Air, chance: () => number): Party => {
  const all = ROWS.filter((r) => (r.stand ?? false) === stand && fits(r, air)),
    others = air.had?.size ? all.filter((r) => !air.had?.has(r.id)) : all,
    row = pick(others.length ? others : all, (r) => r.share, chance());
  return {
    id: row.id,
    stand,
    by: row.by ?? (row.wall ? (row.who[0].act === "sleeps" ? "shut" : "wall") : undefined),
    off: row.off ? span(row.off, chance()) : 0.5,
    apart: row.apart,
    pace: span(row.pace ?? [0, 0], chance()),
    members: row.who
      .map(
        (w, k): Member => ({
          as: w.as as Role,
          side: w.side ?? 0,
          back: w.back ?? 0,
          act: w.act ?? (stand ? "stand" : "walk"),
          carry: w.carry ? pick(Object.entries(w.carry), ([, n]) => n, chance())[0] : "",
          size: span(w.size ?? [0.95, 1.05], chance()),
          dog: w.dog ?? false,
          pack: w.pack !== undefined && chance() < w.pack,
          ears: w.ears !== undefined && chance() < w.ears,
          brolly: chance() < table.brolly && (k === 0 || stand || (w.back ?? 0) !== 0),
        }),
      )
      .map((m) => (air.past ? dated(m) : m)),
  };
};
/** Held before the chest like an umbrella, and kept in the rain. */
export const HELD: readonly string[] = ["cup", "phone", "mic"];
export const doing = (
  { act, brolly }: Pick<Member, "act" | "brolly">,
  carry: string,
  rain: number,
): { act: string; carry: string } =>
  HELD.includes(carry)
    ? act === "walk" || act === "stand"
      ? { act: act === "walk" ? "umbrella" : "umbrella-stand", carry }
      : { act, carry: "" }
    : rain > WET && brolly && (act === "walk" || act === "stand")
      ? { act: act === "walk" ? "umbrella" : "umbrella-stand", carry: "umbrella" }
      : { act: carry === "bag" && act === "walk" ? "bag" : act, carry: carry === "bag" && act !== "walk" ? "" : carry };
/** One of them whom nobody near has, else one whom nobody in the party has. */
export const freeOf = (
  all: readonly number[],
  taken: ReadonlySet<number>,
  at: number,
  mine: ReadonlySet<number> = taken,
): number => {
  const free = all.filter((k) => !taken.has(k)),
    others = free.length ? free : all.filter((k) => !mine.has(k)),
    from = others.length ? others : all;
  return from[Math.floor(at * from.length)] ?? 0;
};
export const kindFor = (
  as: Exclude<Role, "suit">,
  ids: readonly string[],
  grown: number,
  taken: ReadonlySet<number>,
  at: number,
  /** Who is in the same party already: no twins there, however many are about. */ mine: ReadonlySet<number> = taken,
  ready?: (kind: number) => boolean,
): number => {
  const fit = (id: string, k: number) =>
      as === "child" ? k >= grown : k < grown && (as === "adult" || table[as].includes(id)),
    all = ids.flatMap((id, k) => (fit(id, k) && (ready?.(k) ?? true) ? [k] : []));
  return ready && !all.length ? -1 : freeOf(all, taken, at, mine);
};
