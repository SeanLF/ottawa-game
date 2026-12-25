import { z } from "zod";
import { type Event, WHAT, type What } from "../happens.ts";
import { restoredAs } from "../state.ts";
import raw from "./pays.json" with { type: "json" };

const whole = z.number().int(), pay = z.strictObject({ event: z.enum(Object.keys(WHAT) as [What, ...What[]]), kinds: z.array(z.string().min(1)).min(1), sum: whole.positive(), /** How many of them fill two to three minutes. */ job: whole.positive(), says: z.string().min(1).max(24) });
/** What he starts with, how far below zero he can fall, how many entries are kept one by one, and what each event pays. */
export const table = z.strictObject({ starts: whole, floor: whole.max(0), holds: whole.positive(), pays: z.array(pay).min(1) }).parse(raw);
const entry = z.object({ id: z.string().min(1), at: z.number(), sum: whole, says: z.string() });
export type Entry = z.infer<typeof entry>;
export type Book = readonly Entry[];
const START = "start", first: Entry = { id: START, at: 0, sum: table.starts, says: "To begin with" };
const shape = z.object({ entries: z.array(z.unknown()).default([]) });

/** Two books as one: every entry once, in order. The start is the later of the two, and what it already holds is not counted again. */
export const joined = (a: Book, b: Book): Book => {
  const start = [...a, ...b].reduce((s, e) => (e.id === START && e.at > s.at ? e : s), first), rest = new Map([...a, ...b].filter((e) => e.id !== START && e.at > start.at).map((e) => [e.id, e]));
  return [start, ...[...rest.values()].sort((p, q) => p.at - q.at || (p.id < q.id ? -1 : 1))];
};
/** What was saved, without the entries that do not fit; a new book holds the money he starts with. */
export const opened = (text: string | null | undefined): Book => {
  try { return joined(restoredAs(shape, JSON.parse(text ?? "{}") ?? {}).entries.flatMap((e) => entry.safeParse(e).data ?? []), []); } catch { return [first]; }
};
export const closed = (book: Book): string => JSON.stringify({ entries: book });
export const balance = (book: Book): number => book.reduce((n, e) => n + e.sum, 0);
/** When a book is full, its older half becomes one sum. */
export const folded = (book: Book, holds = table.holds): Book => {
  if (book.length <= holds) return book;
  const { at } = book[book.length - Math.ceil(holds / 2)], old = book.filter((e) => e.at <= at);
  return [{ ...first, at, sum: balance(old) }, ...book.filter((e) => e.at > at)];
};
type Line = Pick<Entry, "sum" | "says">;
/** What an event pays, if it does. */
export const paid = ({ what, kind }: Event): Line | null => { const row = table.pays.find((p) => p.event === what && p.kinds.includes(kind)); return row ? { sum: row.sum, says: row.says } : null; };
/** A fine takes what he has and never more than down to the floor. */
export const fined = (has: number, fine: number): Line => ({ sum: Math.min(0, Math.max(-Math.round(fine), table.floor - has)), says: "Fine" });

const dollars = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 });
export const money = (sum: number): string => dollars.format(sum);
export const stands = (has: number): string => (has < 0 ? `You owe ${money(-has)}.` : `You have ${money(has)}.`);
export const saysPaid = (has: number, { sum, says }: Line): { title: string; line: string } => ({ title: `${says}: ${money(sum)}`, line: stands(has + sum) });
export const saysFined = (has: number, fine: number): { title: string; line: string } => {
  const { sum } = fined(has, fine), now = has + sum, rest = Math.round(fine) + sum > 0;
  return { title: `Fine: ${money(fine)}`, line: rest ? `You ${has < 0 ? "owed" : "had"} ${money(Math.abs(has))}, now you owe ${money(-now)}. The city writes off the rest.` : stands(now) };
};
