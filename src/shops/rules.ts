import { z } from "zod";
import { CUTS, type Wear, WORN } from "../people/clothes.ts";
import { type Line, money, stands } from "../purse/rules.ts";
import { say } from "../shell/words.ts";
import raw from "./wares.json" with { type: "json" };

const few = z.number().int().positive(), names = z.array(z.string().min(1)).min(1), colour = z.string().regex(/^#[0-9a-f]{6}$/);
export const suit = z.strictObject({ cut: z.enum(CUTS), coat: colour, accent: colour, pieces: z.array(z.enum(Object.keys(WORN) as [keyof typeof WORN, ...(keyof typeof WORN)[]])) });
const gives = z.strictObject({
  /** More hearts in the next round, eaten when it begins. */ hearts: few.optional(),
  /** Hearts back when he has one left. */ mends: few.optional(),
  /** A gun that is full twice over when it runs empty. */ rounds: z.literal(true).optional(),
  /** The share of a hit in a chase that still hurts. */ armour: z.number().positive().max(1).optional(),
  wears: suit.optional(),
  /** A ride for some minutes, from the moment he pays. */ rents: z.strictObject({ ride: z.string().min(1), minutes: few }).optional(),
  /** Drunk at once: it takes one drink off him. */ sobers: z.literal(true).optional(),
  /** Stands at the door through which he leaves. */ ride: z.strictObject({ model: z.string().min(1), paint: colour }).optional(),
}).refine((g) => Object.keys(g).length === 1, "a ware does one thing");
export const ware = z.strictObject({ says: z.string().min(1).max(24), symbol: z.string().min(1), price: few, gives, about: z.string().min(1).max(120) });
const trade = z.strictObject({ id: z.string().min(1), kinds: names, /** What it sells, and what it buys back. */ wares: names });
/** What the shops sell and buy back, for `back` of the price. */
export const table = z.strictObject({ back: z.number().positive().max(1), wares: z.record(z.string().regex(/^[a-z-]+$/), ware), trades: z.array(trade).min(1) }).parse(raw);
export type Suit = z.infer<typeof suit>;
export type Trade = z.infer<typeof trade>;
export interface Ware extends z.infer<typeof ware> { id: string }
export type Goods = Readonly<Record<string, number>>;
export type Uses = "hearts" | "mends" | "rounds";

export const wares: readonly Ware[] = Object.entries(table.wares).map(([id, w]) => ({ id, ...w }));
export const wareOf = (id: string | null): Ware | undefined => wares.find((w) => w.id === id);
/** The trade of a shop, or null where nothing is sold, as at a bank. */
export const tradeOf = (kind: string): Trade | null => table.trades.find((t) => t.kinds.includes(kind)) ?? null;
export const many = (has: Goods, w: Ware): number => has[w.id] ?? 0;
/** Clothes, a vest and a car stay his; what is eaten or opened is gone. */
export const lasts = ({ gives: g }: Ware): boolean => !g.hearts && !g.mends && !g.rounds && !g.rents && !g.sobers;
export const owned = (has: Goods): Ware[] => wares.filter((w) => many(has, w) > 0);
export const sold = (t: Trade): Ware[] => wares.filter((w) => t.wares.includes(w.id));
export const buys = (w: Ware): Line => ({ sum: -w.price, says: `Bought: ${w.says}`, ...(!w.gives.rents && !w.gives.sobers && { goods: { [w.id]: 1 } }) });
export const sells = (w: Ware): Line => ({ sum: Math.floor(w.price * table.back), says: `Sold: ${w.says}`, goods: { [w.id]: -1 } });
export const used = (w: Ware): Line => ({ sum: 0, says: `Used: ${w.says}`, goods: { [w.id]: -1 } });
/** Why he cannot buy it, or null. */
export const bars = (w: Ware, cash: number, has: Goods, old = false): string | null => (lasts(w) && many(has, w) ? "It is yours already." : cash < w.price ? `You need ${money(w.price - cash, old)} more.` : null);
/** The thing he uses up for this now: the smallest that does it. */
export const nextOf = (what: Uses, has: Goods): Ware | null => owned(has).filter((w) => w.gives[what]).sort((a, b) => a.price - b.price)[0] ?? null;
export const armourOf = (has: Goods): number => Math.min(1, ...owned(has).map((w) => w.gives.armour ?? 1));
/** What he wears of the things he bought. What he sold he no longer wears. */
export const suitOf = (worn: string | null, has: Goods): Suit | null => { const w = wareOf(worn); return (w && many(has, w) > 0 && w.gives.wears) || null; };
const ink = (c: string): number => Number.parseInt(c.slice(1), 16);
/** The same person in the clothes he bought: his own gloves and trousers keep their colour. */
export const suited = ([, , leather, on]: Wear, s: Suit): Wear => [ink(s.coat), ink(s.accent), leather, s.pieces.reduce((n, p) => n + WORN[p], 0) + on - on % 16];
/** What a visit to a shop comes to, or null when nothing changed. */
export const receipt = (done: readonly Line[], has: number, old = false): { title: string; line: string } | null => {
  const sum = done.reduce((n, d) => n + d.sum, 0), net = new Map<string, number>();
  for (const { goods = {} } of done) for (const [id, n] of Object.entries(goods)) net.set(id, (net.get(id) ?? 0) + n);
  const list = [...net].filter(([, n]) => n !== 0).map(([id, n]) => `${say(wareOf(id)?.says ?? id)}${Math.abs(n) > 1 ? ` (${Math.abs(n)})` : ""}`);
  return list.length ? { title: sum > 0 ? `Sold for ${money(sum, old)}` : `Bought for ${money(-sum, old)}`, line: `${list.join(", ")}. ${say(stands(has, old))}` } : null;
};
