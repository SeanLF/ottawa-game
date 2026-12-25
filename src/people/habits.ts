import table from "./habits.json" with { type: "json" };

export type Role = "adult" | "old" | "sporty" | "student" | "child";
export interface Air { hour: number; chill: number; rain: number; inside?: boolean; /** The 1890s: nobody jogs, and there are no phones, paper cups or backpacks. */ past?: boolean; /** Only habits of this kind of people. */ of?: string }
export interface Member { as: Role; side: number; back: number; act: string; carry: string; size: number; brolly: boolean; dog: boolean; pack?: boolean }
export interface Party { id: string; stand: boolean; pace: number; /** Metres from the edge of the path, for those who stand. */ off: number; members: Member[] }
interface Who { as: string; side?: number; back?: number; act?: string; carry?: Record<string, number>; size?: number[]; dog?: boolean; /** The share of them with a backpack. */ pack?: number }
interface Row { id: string; of?: string; off?: number[]; stand?: boolean; out?: boolean; share: number; pace?: number[]; hours?: number[][]; chill?: number[]; rain?: number[]; who: Who[] }
export const ROWS: Row[] = table.rows, WET = table.wet, COLOURS = table.colours;
const within = (v: number, range?: number[]): boolean => !range || (v >= range[0] && v <= range[1]), pick = <T>(list: readonly T[], share: (t: T) => number, at: number): T => { let left = at * list.reduce((a, t) => a + share(t), 0); return list.find((t) => (left -= share(t)) < 0) ?? list[list.length - 1]; }, span = ([a, b]: number[], t: number): number => a + (b - a) * t;
export const fits = (row: Row, { hour, chill, rain, inside, of, past }: Air): boolean => row.of === of && !(past && table.later.rows.includes(row.id)) && !(inside && row.out) && (!row.hours || row.hours.some((h) => within(hour, h))) && within(chill, row.chill) && within(rain, row.rain);
/** The same person without what came after the 1890s. */
export const dated = (m: Member): Member => ({ ...m, act: (table.later.acts as Record<string, string>)[m.act] ?? m.act, carry: table.later.carries.includes(m.carry) ? "" : m.carry, pack: false });
export const party = (stand: boolean, air: Air, chance: () => number): Party => {
  const row = pick(ROWS.filter((r) => (r.stand ?? false) === stand && fits(r, air)), (r) => r.share, chance());
  return { id: row.id, stand, off: row.off ? span(row.off, chance()) : 0.5, pace: span(row.pace ?? [0, 0], chance()), members: row.who.map((w, k): Member => ({ as: w.as as Role, side: w.side ?? 0, back: w.back ?? 0, act: w.act ?? (stand ? "stand" : "walk"), carry: w.carry ? pick(Object.entries(w.carry), ([, n]) => n, chance())[0] : "", size: span(w.size ?? [0.95, 1.05], chance()), dog: w.dog ?? false, pack: w.pack !== undefined && chance() < w.pack, brolly: chance() < table.brolly && (k === 0 || stand || (w.back ?? 0) !== 0) })).map((m) => (air.past ? dated(m) : m)) };
};
/** Held before the chest like an umbrella, and kept in the rain. */
export const HELD: readonly string[] = ["cup", "phone"];
export const doing = ({ act, brolly }: Pick<Member, "act" | "brolly">, carry: string, rain: number): { act: string; carry: string } => HELD.includes(carry) ? (act === "walk" || act === "stand" ? { act: act === "walk" ? "umbrella" : "umbrella-stand", carry } : { act, carry: "" }) : rain > WET && brolly && (act === "walk" || act === "stand") ? { act: act === "walk" ? "umbrella" : "umbrella-stand", carry: "umbrella" } : { act: carry === "bag" && act === "walk" ? "bag" : act, carry: carry === "bag" && act !== "walk" ? "" : carry };
export const kindFor = (as: Role, ids: readonly string[], grown: number, taken: ReadonlySet<number>, at: number): number => { const fit = (id: string, k: number) => (as === "child" ? k >= grown : k < grown && (as === "adult" || table[as].includes(id))), all = ids.flatMap((id, k) => (fit(id, k) ? [k] : [])), free = all.filter((k) => !taken.has(k)), from = free.length ? free : all; return from[Math.floor(at * from.length)] ?? 0; };
