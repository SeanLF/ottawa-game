import { z } from "zod";
import { say } from "../../base/core/translation.ts";
import { type Line, money, stands } from "../money/rules.ts";
import places from "./bake-menus.json" with { type: "json" };
import raw from "./menus.json" with { type: "json" };

const text = z.string().min(1),
  names = z.array(text),
  month = z.number().int().min(1).max(12),
  share = z.number().positive();
const said = {
  says: text.max(30),
  line: text.max(64),
  warmth: z.enum(["hot", "cold"]),
  veg: z.literal(true).optional(),
};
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
  warmth: "hot" | "cold";
  price: number | null;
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
export const menuOf = (name: string): Menu | null => menus.get(kitchens[name] ?? "") ?? null;
export const never = (name: string): boolean => places.never.includes(name);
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
export const pays = (price: number, cash: number): "cash" | "tab" | null =>
  cash >= price || !price ? "cash" : cash - price >= table.tab ? "tab" : null;
export const credit = (menu: Menu, cash: number, old = false): string | null => {
  const ways = menu.sections.flatMap((s) => s.dishes).flatMap((d) => (d.price === null ? [] : [pays(d.price, cash)]));
  if (ways.every((w) => w === "cash")) return null;
  return ways.includes("tab")
    ? `What you cannot pay goes on the tab. There is room for ${money(Math.min(cash, 0) - table.tab, old)} more.`
    : "Your tab is as long as the menu. The water is still free.";
};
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
