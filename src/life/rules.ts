import { z } from "zod";
import { balance, closed, opened, table as purse } from "../purse/rules.ts";
import type { Store } from "../shell/hand.ts";
import type { Sheet } from "../taking/charges.ts";
import { ages, type Age } from "../you/ages.ts";
import { grown, recipe, type Recipe, surprise } from "../you/recipe.ts";
import raw from "./life.json" with { type: "json" };

const n = z.number().positive(),
  share = z.number().min(0).max(1),
  IDS = ["return", "inherit", "anew"] as const,
  DEEDS = ["killed", "mountie", "child", "shot"] as const;
export type Ending = (typeof IDS)[number];
export const table = z
  .strictObject({
    why: z.string(),
    dies: n,
    sorry: share,
    greys: n,
    cane: n,
    starts: z.strictObject({ teen: n, adult: n, older: n }),
    years: z.record(z.enum(DEEDS), n),
    endings: z
      .array(
        z.strictObject({
          id: z.enum(IDS),
          says: z.string().min(1),
          note: z.string().min(1),
          keeps: z.union([z.literal("all"), z.strictObject({ money: share, skills: share, garage: z.boolean() })]),
        }),
      )
      .min(1),
  })
  .parse(raw);
/** His age in years, how many of them he spent in jail, and how often they got him. */
const shape = z.object({ age: n.max(table.dies), inside: z.number().nonnegative(), arrests: z.number().nonnegative() });
export type Life = z.infer<typeof shape>;
const stageOf = (age: number): "teen" | "adult" | "older" => (age >= 60 ? "older" : age >= 20 ? "adult" : "teen");
/** What was saved. Whoever chose another age for himself has the years of that age. */
export const lived = (text: string | null, now: Age): Life => {
  let was: Life | undefined;
  try {
    was = shape.safeParse(JSON.parse(text ?? "null")).data;
  } catch {
    was = undefined;
  }
  const stage = now === "teen" || now === "older" ? now : "adult";
  return was && stageOf(was.age) === stage ? was : { inside: 0, arrests: 0, ...was, age: table.starts[stage] };
};
export interface Term {
  years: number /** He does not come out again. */;
  dies: boolean;
}
/** What he gets for what is on his sheet, for the one who is sorry and the one who is not. Null: a fine is enough. At the War Memorial and with an airliner nobody plays with it. */
export const sentenced = (sheet: Sheet, { age }: Life): { sorry: Term; jail: Term } | null => {
  const years =
      sheet.has("memorial") || sheet.has("jet")
        ? 0
        : DEEDS.reduce((sum, what) => sum + (sheet.get(what) ?? 0) * table.years[what], 0),
    term = (long: number): Term => ({ years: Math.min(long, table.dies - age), dies: age + long >= table.dies });
  return years ? { sorry: term(Math.ceil(years * table.sorry)), jail: term(years) } : null;
};
export const served = (was: Life, years: number): Life => ({
  age: was.age + years,
  inside: was.inside + years,
  arrests: was.arrests + 1,
});
/** The same person after so many years: in the clothes he went in with, grey first, then old, then with a cane. */
export const aged = (who: Recipe, to: number): Recipe => {
  if (ages[who.age].young) return who;
  const next = stageOf(to),
    one = next === who.age ? who : grown(who, next);
  return {
    ...one,
    ...(to >= table.greys && one.hairColour !== "white" && { hairColour: "grey" as const }),
    ...(to >= table.cane && { cane: true }),
  };
};
/** Who goes on after him keeps the city as it is, and has a share of what he had. Debts die with him. */
export const passed = (store: Store, id: Ending, at: number, random: () => number = Math.random): void => {
  const keeps = table.endings.find((e) => e.id === id)?.keeps;
  if (!keeps || keeps === "all") return;
  const object = z.record(z.string(), z.unknown()).catch({}),
    read = (key: string): Record<string, unknown> => {
      try {
        return object.parse(JSON.parse(store.getItem(key) ?? "{}"));
      } catch {
        return {};
      }
    };
  const { ride: _, fly: __, ...world } = read("world"),
    was = recipe.catch(() => surprise(random)).parse(world.who),
    next = surprise(random);
  store.setItem("world", JSON.stringify({ ...world, who: keeps.money ? { ...next, skin: was.skin } : next }));
  const left = Math.floor(Math.max(0, balance(opened(store.getItem("purse")))) * keeps.money);
  store.setItem(
    "purse",
    closed([{ id: "start", at: Math.max(1, at), sum: Math.max(left, purse.starts), says: "To begin with" }]),
  );
  const points = object.parse(read("skills").points);
  if (keeps.skills)
    store.setItem(
      "skills",
      JSON.stringify({
        points: Object.fromEntries(Object.entries(points).map(([k, v]) => [k, Number(v) * keeps.skills])),
      }),
    );
  else store.removeItem("skills");
  if (!keeps.garage) store.removeItem("garage");
  store.removeItem("worn");
  store.removeItem("life");
};
