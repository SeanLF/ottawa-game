import { keptFrom } from "../you/young.ts";
import { z } from "zod";
import { CUTS, type Wear, WORN } from "../people/clothes.ts";
import { table as hours } from "../day/shape.ts";
import { type Line, money, stands } from "../purse/rules.ts";
import { say } from "../shell/words.ts";
import skills from "../skills/skills.json" with { type: "json" };
import parts from "../you/parts.json" with { type: "json" };
import { coverOf, haircuts, keyOf, type Recipe, settled } from "../you/recipe.ts";
import raw from "./wares.json" with { type: "json" };

const few = z.number().int().positive(),
  names = z.array(z.string().min(1)).min(1),
  colour = z.string().regex(/^#[0-9a-f]{6}$/);
export const suit = z.strictObject({
  cut: z.enum(CUTS),
  coat: colour,
  accent: colour,
  pieces: z.array(z.enum(Object.keys(WORN) as [keyof typeof WORN, ...(keyof typeof WORN)[]])),
});
const keys = <T extends object>(of: T) => z.enum(Object.keys(of) as [keyof T & string, ...(keyof T & string)[]]);
/** What a hairdresser, an optician or a tailor changes about him; "next" is the hair after his own in the list. */
const looks = z
  .strictObject({
    hair: z.literal("next"),
    hairColour: keys({ ...parts.hairColours, own: "" }),
    glasses: z.boolean(),
    topColour: keys(parts.colours),
    trousersColour: keys(parts.colours),
  })
  .partial();
const gives = z
  .strictObject({
    /** More hearts in the next round, eaten when it begins. */ hearts: few.optional(),
    /** Hearts back when he has one left. */ mends: few.optional(),
    /** A gun that is full twice over when it runs empty. */ rounds: z.literal(true).optional(),
    /** The share of a hit in a chase that still hurts. */ armour: z.number().positive().max(1).optional(),
    wears: suit.optional(),
    /** A ride for some minutes, from the moment he pays. */ rents: z
      .strictObject({ ride: z.string().min(1), minutes: few })
      .optional(),
    /** Drunk at once: it takes one drink off him. */ sobers: z.literal(true).optional(),
    /** Health at once, out of a hundred. */ heals: few.max(100).optional(),
    looks: looks.optional(),
    /** A lesson, or something that makes one. */ trains: z
      .strictObject({ skill: z.enum(skills.skills.map((s) => s.id) as [string, ...string[]]), points: few })
      .optional(),
    /** Its price is another one in every shop. */ worth: z.literal(true).optional(),
    /** Money that no fine can reach. */ saves: z.literal(true).optional(),
    /** For somebody in the street. */ gift: z.literal(true).optional(),
    /** It has a line for whoever opens it. */ reads: z.literal(true).optional(),
    /** The same, in his skin: nobody buys it back. */ inks: z.literal(true).optional(),
    /** The clock goes on: so many hours, or until he wakes up, in full health. */ passes: z
      .union([
        z.strictObject({ hours: z.number().positive().max(6) }),
        z.strictObject({ until: z.number().min(4).max(12) }),
      ])
      .optional(),
    /** His for good, on the wheel, and it stands at the door. */ ride: z
      .strictObject({ model: z.string().min(1), paint: colour })
      .optional(),
  })
  .refine((g) => Object.keys(g).length === 1, "a ware does one thing");
const ware = z
  .strictObject({
    says: z.string().min(1).max(24),
    symbol: z.string().min(1),
    price: few,
    gives,
    about: z.string().min(1).max(120),
    line: z.string().min(1).max(120).optional(),
  })
  .refine(
    (w) => !!w.line === !!(w.gives.reads || w.gives.inks || w.gives.passes),
    "what is read or slept through has a line, and nothing else has",
  );
const trade = z.strictObject({
  id: z.string().min(1),
  kinds: names,
  /** Only shops with one of these in their name; the first trade that fits is the one. */ called: names.optional(),
  /** And none of these. */ not: names.optional(),
  /** Shops without a room, sold to on the pavement: `kinds` is then the sort on the map, `says` the word at the door, and it is open like the `open` of day.json. */ door: z
    .strictObject({
      says: z.string().min(1).max(12),
      open: z.enum(hours.rooms.map((r) => r.name) as [string, ...string[]]),
    })
    .optional(),
  /** Where it also sells inside a hall: the place before the desk, in metres of the city. */ desks: z
    .array(z.strictObject({ name: z.string().min(1), at: z.tuple([z.number(), z.number()]) }))
    .optional(),
  /** What it sells, and what it buys back. */ wares: names,
  /** It buys whatever he has. */ takes: z.literal("all").optional(),
  /** The share of the price that it pays, if not `back`. */ rate: z.number().positive().max(1).optional(),
  verbs: z.strictObject({ buy: z.string().min(1), sell: z.string().min(1) }).optional(),
});
const said = z.string().min(1).max(64),
  clerk = z.strictObject({ kinds: z.array(z.string().min(1)), says: said });
/** What the shops sell and buy back, for `back` of the price. */
export const table = z
  .strictObject({
    back: z.number().positive().max(1),
    wares: z.record(z.string().regex(/^[a-z-]+$/), ware),
    trades: z.array(trade).min(1),
    /** What somebody says who has nothing to sell; the last one is for everybody else. */ clerks: z
      .array(clerk)
      .min(1),
    /** What people say to a gift. */ thanks: z.strictObject({
      says: z.array(said).min(1),
      officer: z.strictObject({ says: said }),
      nobody: z.strictObject({ says: said }),
    }),
  })
  .parse(raw);
export type Suit = z.infer<typeof suit>;
export type Trade = z.infer<typeof trade>;
export type Looks = z.infer<typeof looks>;
export interface Ware extends z.infer<typeof ware> {
  id: string /** What this shop pays for it, where that is not `back` of the price. */;
  back?: number;
}
export type Goods = Readonly<Record<string, number>>;
export type Uses = "hearts" | "mends" | "rounds";

export const wares: readonly Ware[] = Object.entries(table.wares).map(([id, w]) => ({ id, ...w }));
export const wareOf = (id: string | null): Ware | undefined => wares.find((w) => w.id === id);
const trades =
  (doors: boolean) =>
  (kind: string, name = ""): Trade | null => {
    const called = name.toLowerCase(),
      has = (w: string): boolean => called.includes(w);
    return (
      table.trades.find(
        (t) => !!t.door === doors && t.kinds.includes(kind) && (!t.called || t.called.some(has)) && !t.not?.some(has),
      ) ?? null
    );
  };
/** The trade of a shop by its kind and its name, or null where nothing is sold. */
export const tradeOf = trades(false);
const atDoors = trades(true);
/** The same for a shop without a room, by its sort on the map. */
export const doorTrade = (sort: string, name = ""): Trade | null => atDoors(sort.split("/").pop() ?? "", name);
/** The desk in a hall that he stands before. */
export const deskAt = (x: number, y: number, reach: number): { name: string; trade: Trade } | null => {
  for (const trade of table.trades)
    for (const { name, at } of trade.desks ?? []) if (Math.hypot(at[0] - x, at[1] - y) < reach) return { name, trade };
  return null;
};
/** What a clerk says who has nothing to sell. */
export const clerkSays = (kind: string): string =>
  (table.clerks.find((c) => c.kinds.includes(kind)) ?? table.clerks[table.clerks.length - 1]).says;
export const many = (has: Goods, w: Ware): number => has[w.id] ?? 0;
/** It is done to him when he pays, and there is nothing to carry. */
export const atOnce = ({ gives: g }: Ware): boolean =>
  !!(g.rents || g.sobers || g.heals || g.looks || g.trains || g.passes);
/** Clothes, a vest, a book and a car stay his and he needs one; of everything else he can have many. */
export const lasts = (w: Ware): boolean => {
  const g = w.gives;
  return !atOnce(w) && !g.hearts && !g.mends && !g.rounds && !g.worth && !g.saves && !g.gift;
};
export const owned = (has: Goods): Ware[] => wares.filter((w) => many(has, w) > 0);
export const sold = (t: Trade): Ware[] => wares.filter((w) => t.wares.includes(w.id)).sort((a, b) => a.price - b.price);
/** What it buys back: what it sells, or all that he can carry. Nobody deals in tattoos, and savings stay in the banks. */
export const bought = (t: Trade): Ware[] =>
  wares.filter((w) => !atOnce(w) && !w.gives.inks && (t.takes ? !w.gives.saves : t.wares.includes(w.id)));
const SWING = 0.12,
  STEP = 5,
  toss = (s: string): number => {
    let h = 2166136261;
    for (const c of s) h = Math.imul(h ^ (c.codePointAt(0) ?? 0), 16777619);
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
  };
/** The price in this very shop: for a thing of worth always the same one there, and another one elsewhere. */
export const tagged = (w: Ware, t: Trade, shop: string): Ware => {
  const price = w.gives.worth
    ? Math.max(STEP, Math.round((w.price * (1 + SWING * (2 * toss(`${shop} ${w.id}`) - 1))) / STEP) * STEP)
    : w.price;
  return { ...w, price, back: Math.floor(price * (w.gives.saves ? 1 : (t.rate ?? table.back))) };
};
/** The same person after the hairdresser, the optician or the tailor. */
export const looked = (r: Recipe, { hair, ...rest }: Looks): Recipe => {
  const all = haircuts(r.body);
  return settled({
    ...r,
    ...rest,
    ...(hair && !coverOf(r.hair) && { hair: all[(all.indexOf(r.hair) + 1) % all.length] }),
  });
};
export const buys = (w: Ware): Line => ({
  sum: -w.price,
  says: `Bought: ${w.says}`,
  ...(!atOnce(w) && { goods: { [w.id]: 1 } }),
});
export const sells = (w: Ware): Line => ({
  sum: w.back ?? Math.floor(w.price * table.back),
  says: `Sold: ${w.says}`,
  goods: { [w.id]: -1 },
});
export const used = (w: Ware): Line => ({ sum: 0, says: `Used: ${w.says}`, goods: { [w.id]: -1 } });
/** Why he cannot buy it, or null. */
export const bars = (w: Ware, cash: number, has: Goods, old = false, who?: Recipe): string | null =>
  (who && keptFrom(who.age, w)) ??
  (lasts(w) && many(has, w)
    ? "It is yours already."
    : w.gives.looks && who && keyOf(looked(who, w.gives.looks)) === keyOf(who)
      ? "You have that already."
      : cash < w.price
        ? `You need ${money(w.price - cash, old)} more.`
        : null);
/** The thing he uses up for this now: the smallest that does it. */
export const nextOf = (what: Uses, has: Goods): Ware | null =>
  owned(has)
    .filter((w) => w.gives[what])
    .sort((a, b) => a.price - b.price)[0] ?? null;
export const armourOf = (has: Goods): number => Math.min(1, ...owned(has).map((w) => w.gives.armour ?? 1));
/** What he wears of the things he bought. What he sold he no longer wears. */
export const suitOf = (worn: string | null, has: Goods): Suit | null => {
  const w = wareOf(worn);
  return (w && many(has, w) > 0 && w.gives.wears) || null;
};
const ink = (c: string): number => Number.parseInt(c.slice(1), 16);
/** The same person in the clothes he bought: his own gloves and trousers keep their colour. */
export const suited = ([, , leather, on]: Wear, s: Suit): Wear => [
  ink(s.coat),
  ink(s.accent),
  leather,
  s.pieces.reduce((n, p) => n + WORN[p], 0) + on - (on % 16),
];
/** What a visit to a shop comes to, or null when nothing changed. */
export const receipt = (done: readonly Line[], has: number, old = false): { title: string; line: string } | null => {
  const sum = done.reduce((n, d) => n + d.sum, 0),
    net = new Map<string, number>();
  for (const { goods = {} } of done) for (const [id, n] of Object.entries(goods)) net.set(id, (net.get(id) ?? 0) + n);
  const left = [...net].filter(([, n]) => n !== 0),
    banked = left.length > 0 && left.every(([id]) => wareOf(id)?.gives.saves),
    list = [
      ...left,
      ...[
        ...Map.groupBy(
          done.filter((d) => !d.goods),
          (d) => d.says.replace(/^Bought: /, ""),
        ),
      ].map(([says, all]): [string, number] => [says, all.length]),
    ].map(([id, n]) => `${say(wareOf(id)?.says ?? id)}${Math.abs(n) > 1 ? ` (${Math.abs(n)})` : ""}`);
  return list.length
    ? {
        title:
          sum > 0
            ? `${banked ? "Took out" : "Sold for"} ${money(sum, old)}`
            : `${banked ? "Put in" : "Bought for"} ${money(-sum, old)}`,
        line: `${list.join(", ")}. ${say(stands(has, old))}`,
      }
    : null;
};
