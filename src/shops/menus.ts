import { z } from "zod";
import { type Line, money, stands } from "../purse/rules.ts";
import { say } from "../shell/words.ts";
import places from "./kitchens.json" with { type: "json" };
import raw from "./menus.json" with { type: "json" };

const text = z.string().min(1),
  names = z.array(text),
  month = z.number().int().min(1).max(12),
  share = z.number().positive();
const said = {
  says: text.max(30),
  line: text.max(64),
  warmth: z.enum(["hot", "cold"]),
  /** Nothing in it that had a face. */ veg: z.literal(true).optional(),
};
/** A dish has its price; what a bar pours costs what src/drink says. */
const dish = z.union([
  z.strictObject({ ...said, price: z.number().int().min(0) }),
  z.strictObject({ ...said, pours: z.literal(true) }),
]);
const kitchen = z.strictObject({
  says: text.max(30),
  from: names,
  called: names,
  sections: z.array(z.strictObject({ says: text.max(24), dishes: names.min(1) })).min(1),
});
export const table = z
  .strictObject({
    why: text,
    each: share,
    least: share,
    tab: z.number().int().negative(),
    weather: z.strictObject({ more: share, hot: z.array(month), cold: z.array(month) }),
    kitchens: z.record(text, kitchen),
    dishes: z.record(text, dish),
  })
  .parse(raw);
export interface Dish {
  id: string;
  says: string;
  line: string;
  warmth: "hot" | "cold" /** Null for what the bar pours. */;
  price: number | null /** One says so of food; a drink needs no sign. */;
  veg: boolean;
}
export interface Menu {
  id: string;
  says: string;
  sections: readonly { says: string; dishes: readonly Dish[] }[];
}
const kitchens: Readonly<Record<string, string>> = places.kitchens;

export const dishOf = (id: string): Dish => {
  const { says, line, warmth, veg = false, ...one } = table.dishes[id];
  return { id, says, line, warmth, veg, price: "price" in one ? one.price : null };
};
const menus = new Map<string, Menu>(
  Object.entries(table.kitchens).map(([id, { says, sections }]) => [
    id,
    { id, says, sections: sections.map((s) => ({ says: s.says, dishes: s.dishes.map(dishOf) })) },
  ]),
);
/** What a place of this name serves, or null while its kitchen has no menu yet. */
export const menuOf = (name: string): Menu | null => menus.get(kitchens[name] ?? "") ?? null;
/** On the map it is among the restaurants, and it is none: nothing is sold there. */
export const never = (name: string): boolean => places.never.includes(name);
/** The health a dish gives: the more the dearer it is, and something hot does more in winter, something cold in summer. */
export const heals = ({ price, warmth }: Pick<Dish, "price" | "warmth">, now: number): number => {
  const { each, least, weather } = table;
  return price === null
    ? 0
    : Math.min(
        100,
        Math.max(least, Math.round((price * each * (weather[warmth].includes(now) ? weather.more : 1)) / 5) * 5),
      );
};
export const ate = ({ says, price }: Dish): Line => ({ sum: -(price ?? 0), says: `Ate: ${says}` });
/** How he pays: with what he has, on the tab, or not at all. Nobody goes hungry over a fine, and water is free. */
export const pays = (price: number, cash: number): "cash" | "tab" | null =>
  cash >= price || !price ? "cash" : cash - price >= table.tab ? "tab" : null;
/** The one line about money over the menu, or null while he can pay for all of it. */
export const credit = (menu: Menu, cash: number, old = false): string | null => {
  const ways = menu.sections.flatMap((s) => s.dishes).flatMap((d) => (d.price === null ? [] : [pays(d.price, cash)]));
  if (ways.every((w) => w === "cash")) return null;
  return ways.includes("tab")
    ? `What you cannot pay goes on the tab. There is room for ${money(Math.min(cash, 0) - table.tab, old)} more.`
    : "Your tab is as long as the menu. The water is still free.";
};
/** What a meal comes to, for the note after it; null when he had nothing but water. */
export const bill = (had: readonly Dish[], has: number, old = false): { title: string; line: string } | null => {
  const sum = had.reduce((n, d) => n + (d.price ?? 0), 0),
    list = [
      ...Map.groupBy(
        had.filter((d) => d.price),
        (d) => d.says,
      ),
    ].map(([says, all]) => `${say(says)}${all.length > 1 ? ` (${all.length})` : ""}`);
  return sum ? { title: `A meal for ${money(sum, old)}`, line: `${list.join(", ")}. ${say(stands(has, old))}` } : null;
};
