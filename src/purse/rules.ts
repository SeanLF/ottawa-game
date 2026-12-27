import { local } from "../shell/words.ts";
import { z } from "zod";
import { type Event, WHAT, type What } from "../core/happens.ts";
import { restoredAs } from "../core/state.ts";
import raw from "./pays.json" with { type: "json" };

const whole = z.number().int(),
  pay = z.strictObject({
    event: z.enum(Object.keys(WHAT) as [What, ...What[]]),
    kinds: z.array(z.string().min(1)).min(1),
    sum: whole.positive(),
    /** How many of them fill two to three minutes. */ job: whole.positive(),
    says: z.string().min(1).max(24),
  });
/** What he starts with, how far below zero he can fall, how many entries are kept one by one, how many dollars of today a dollar of 1893 is worth (an estimate, not a source), and what each event pays. */
export const table = z
  .strictObject({
    starts: whole,
    floor: whole.max(0),
    holds: whole.positive(),
    old: whole.positive(),
    pays: z.array(pay).min(1),
  })
  .parse(raw);
const entry = z.object({
  id: z.string().min(1),
  at: z.number(),
  sum: whole,
  says: z.string(),
  /** What he got, and with a minus what he gave away or used up. */ goods: z.record(z.string(), whole).optional(),
});
type Entry = z.infer<typeof entry>;
export type Book = readonly Entry[];
const START = "start",
  first: Entry = { id: START, at: 0, sum: table.starts, says: "To begin with" };
const shape = z.object({ entries: z.array(z.unknown()).default([]) });

/** Two books as one: every entry once, in order. The start is the later of the two, and what it already holds is not counted again. */
export const joined = (a: Book, b: Book): Book => {
  const start = [...a, ...b].reduce((s, e) => (e.id === START && e.at > s.at ? e : s), first),
    rest = new Map([...a, ...b].filter((e) => e.id !== START && e.at > start.at).map((e) => [e.id, e]));
  return [start, ...[...rest.values()].sort((p, q) => p.at - q.at || (p.id < q.id ? -1 : 1))];
};
/** What was saved, without the entries that do not fit; a new book holds the money he starts with. */
export const opened = (text: string | null | undefined): Book => {
  try {
    return joined(
      restoredAs(shape, JSON.parse(text ?? "{}") ?? {}).entries.flatMap((e) => entry.safeParse(e).data ?? []),
      [],
    );
  } catch {
    return [first];
  }
};
export const closed = (book: Book): string => JSON.stringify({ entries: book });
export const balance = (book: Book): number => book.reduce((n, e) => n + e.sum, 0);
/** What he has from the shops: each thing and how many. */
export const goodsOf = (book: Book): Record<string, number> => {
  const all: Record<string, number> = {};
  for (const { goods = {} } of book) for (const [id, n] of Object.entries(goods)) all[id] = (all[id] ?? 0) + n;
  return Object.fromEntries(Object.entries(all).filter(([, n]) => n > 0));
};
/** When a book is full, its older half becomes one sum. */
export const folded = (book: Book, holds = table.holds): Book => {
  if (book.length <= holds) return book;
  const { at } = book[book.length - Math.ceil(holds / 2)],
    old = book.filter((e) => e.at <= at);
  return [{ ...first, at, sum: balance(old), goods: goodsOf(old) }, ...book.filter((e) => e.at > at)];
};
export type Line = Pick<Entry, "sum" | "says" | "goods">;
/** Nobody spends what he does not have, or gives away a thing twice. A kitchen may trust him further than that: down to `floor`. */
export const may = (book: Book, { sum, goods = {} }: Line, floor = 0): boolean => {
  const has = goodsOf(book);
  return (
    (sum >= 0 || balance(book) + sum >= floor) && Object.entries(goods).every(([id, n]) => (has[id] ?? 0) + n >= 0)
  );
};
/** What an event pays, if it does. */
export const paid = ({ what, kind }: Event): Line | null => {
  const row = table.pays.find((p) => p.event === what && p.kinds.includes(kind));
  return row ? { sum: row.sum, says: row.says } : null;
};
/** A fine takes what he has and never more than down to the floor. */
export const fined = (has: number, fine: number): Line => ({
  sum: Math.min(0, Math.max(-Math.round(fine), table.floor - has)),
  says: "Fine",
});

const dollars = local(
  (locale) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "CAD",
      currencyDisplay: "narrowSymbol",
      trailingZeroDisplay: "stripIfInteger",
    }),
);
/** The purse holds dollars of today. In the 1890s the same money is said in the dollars of 1893, in sums that read well: cents, then steps of five cents, then whole dollars. */
const priced = (sum: number, old: boolean): number => {
  const all = old ? sum / table.old : sum,
    step = !old || all >= 10 ? 1 : all < 1 ? 100 : 20;
  return Math.round(all * step) / step;
};
export const money = (sum: number, old = false): string => {
  const all = priced(Math.abs(sum), old);
  return `${sum < 0 ? "−" : ""}${all > 0 && all < 1 ? `${Math.round(all * 100)}¢` : dollars().format(all)}`;
};
export const stands = (has: number, old = false): string =>
  has < 0 ? `You owe ${money(-has, old)}.` : `You have ${money(has, old)}.`;
export const saysPaid = (has: number, { sum, says }: Line, old = false): { title: string; line: string } => ({
  title: `${says}: ${money(sum, old)}`,
  line: stands(has + sum, old),
});
export const saysFined = (has: number, fine: number, old = false): { title: string; line: string } => {
  const { sum } = fined(has, fine),
    now = has + sum,
    rest = Math.round(fine) + sum > 0;
  return {
    title: `Fine: ${money(fine, old)}`,
    line: rest
      ? `You ${has < 0 ? "owed" : "had"} ${money(Math.abs(has), old)}, now you owe ${money(-now, old)}. The city writes off the rest.`
      : stands(now, old),
  };
};
