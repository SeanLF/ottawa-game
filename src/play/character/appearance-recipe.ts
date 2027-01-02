import { z } from "zod";
import { WORN } from "../../life/people/clothes.ts";
import wardrobe from "../../life/people/wardrobe.json" with { type: "json" };
import { isYoung } from "./age-limits.ts";
import { AGES, type Age, ages, facesAt } from "./ages.ts";
import { type Body, COSTUMES, type Costume, costumeOf, earns, OUTFITS, type Outfit, outfits } from "./costumes.ts";
import rows from "./parts.json" with { type: "json" };
import { FIRST, ids } from "./people.ts";

export type { Body };

const picked = <T extends string>(of: Record<T, unknown>) =>
  z.enum(["own", ...(Object.keys(of) as T[])]).catch("own" as never);
export const asked = z.object({
  body: z.enum(["woman", "man"]),
  face: z.string(),
  skin: picked(rows.skins),
  hair: z.string(),
  hairColour: picked(rows.hairColours),
  eyes: picked(rows.eyes),
  beard: z.enum(["own", ...rows.beards]).catch("own"),
  glasses: z.boolean().catch(false),
  top: z.string(),
  topColour: picked(rows.colours),
  trousers: z.string(),
  trousersColour: picked(rows.colours),
  costume: z.enum(["none", ...COSTUMES]).catch("none"),
  age: z.enum(AGES).catch("adult"),
  cane: z.boolean().catch(false),
  wrapColour: picked(rows.colours),
});
export type Recipe = z.infer<typeof asked>;
const { faces, hairs, tops, trousers } = rows as Record<
  "faces" | "hairs" | "tops" | "trousers",
  Record<Body, readonly string[]>
>;
export const choices = { faces, hairs, tops, trousers };
const crowd = rows.crowd as Record<Body, readonly string[]>;
export const isWhole = (top: string): boolean => rows.whole.includes(top);
export const coverOf = (hair: string): "all" | "crown" | null =>
  (rows.covers as Record<string, "all" | "crown" | undefined>)[hair] ?? null;
export const beneath = (hair: string): string => (rows.heads as Record<string, string | undefined>)[hair] ?? hair;
export const fileOf = (id: string): string =>
  `${rows.files}-${(rows.anew as Record<string, string | undefined>)[id] ?? id}.glb`;
export const shodAs = (trousers: string): string =>
  (rows.shod as Record<string, string | undefined>)[trousers] ?? trousers;
export const armsIn = (top: string): string => (rows.arms as Record<string, string | undefined>)[top] ?? top;
export const haircuts = (body: Body): readonly string[] => hairs[body].filter((id) => !coverOf(id));
const isRobe = (top: string): boolean => rows.robes.includes(top);
const known = (of: readonly string[], id: string): string => (of.includes(id) ? id : of[0]);
export const settled = (r: Recipe): Recipe => {
  const top = known(tops[r.body], r.top);
  return {
    ...r,
    face: known(facesAt(r.age, r.body), r.face),
    cane: r.cane && ages[r.age].old === true,
    hair: crowd[r.body].includes(r.hair) ? r.hair : known(hairs[r.body], r.hair),
    top,
    trousers: isWhole(top) ? top : known(trousers[r.body], r.trousers),
    trousersColour: isRobe(top) ? r.topColour : isRobe(r.trousers) ? "own" : r.trousersColour,
    beard: r.body === "man" ? r.beard : "own",
  };
};
export const outfitted = (r: Recipe, id: Outfit): Recipe =>
  asked.parse({ ...r, ...outfits[id][r.body], costume: "none" });
export const outfitOf = (r: Recipe): Outfit | null =>
  r.costume === "none"
    ? (OUTFITS.find((id) => Object.entries(outfits[id][r.body]).every(([k, v]) => r[k as keyof Recipe] === v)) ?? null)
    : null;
export const given = (
  r: Recipe,
  had: Readonly<Record<string, unknown>>,
  won: Readonly<Record<string, unknown>>,
): Recipe | null => {
  const fresh = (id: Parameters<typeof earns>[0]): boolean => {
      const by = earns(id);
      return by !== null && "feat" in by && by.feat in won && !(by.feat in had);
    },
    costume = COSTUMES.find(fresh),
    outfit = isYoung(r.age) ? undefined : OUTFITS.find(fresh);
  return costume ? { ...r, costume } : outfit ? outfitted(r, outfit) : null;
};
export const bodied = (r: Recipe, body: Body, had?: Recipe): Recipe =>
  settled({
    ...r,
    ...(had && { face: had.face, hair: had.hair, top: had.top, trousers: had.trousers, beard: had.beard }),
    body,
  });
export const grown = (r: Recipe, age: Age, had?: Recipe): Recipe => {
  const { hair } = ages[age],
    from = ages[r.age].hair;
  return settled({
    ...r,
    age,
    ...(hair ? { hairColour: hair } : from === r.hairColour ? { hairColour: "own" } : {}),
    ...(had && { face: had.face, beard: had.beard, hairColour: had.hairColour, cane: had.cane }),
  });
};
const bodyOf = (id: string): Body => (id.startsWith("Female") ? "woman" : "man");
export const ready = (id: string): Recipe => ({
  body: bodyOf(id),
  face: id,
  skin: "own",
  hair: id,
  hairColour: "own",
  eyes: "own",
  beard: "own",
  glasses: false,
  top: id,
  topColour: "own",
  trousers: id,
  trousersColour: "own",
  costume: "none",
  age: "adult",
  cane: false,
  wrapColour: "own",
});
export const recipe = z.union([z.enum(ids).transform(ready), asked.transform(settled)]).default(() => ready(FIRST));
export const keyOf = (r: Recipe): string => Object.values(r).join(" ");
export const pure = (r: Recipe): string | null =>
  ages[r.age].young
    ? r.face
    : r.face in wardrobe.people && keyOf({ ...r, age: "adult", cane: false }) === keyOf(ready(r.face))
      ? r.face
      : null;
const coats = rows.coats as Record<string, string>;
export const worn = (r: Recipe): Costume | null => {
  if (r.costume === "none") return null;
  const own = costumeOf(r.costume, r.body),
    [coat, accent, leather, on] = own.wear;
  return coverOf(r.hair) ? { ...own, hat: false, wear: [coat, accent, leather, on & ~(WORN.hat | WORN.scarf)] } : own;
};
export const tailor = (r: Recipe): string =>
  ages[r.age].young ? r.face : (worn(r)?.person ?? pure(r) ?? coats[r.top] ?? r.top);
const of = <T>(list: readonly T[], random: () => number): T =>
  list[Math.min(list.length - 1, Math.floor(random() * list.length))];
export const surprise = (random: () => number = Math.random, age: Age = "adult"): Recipe => {
  const body = of(["woman", "man"] as const, random),
    plain = (list: readonly string[]): string[] => list.filter((id) => !isRobe(id)),
    colour = (): Recipe["topColour"] =>
      random() < 0.5 ? "own" : of(Object.keys(rows.colours) as (keyof typeof rows.colours)[], random);
  return settled({
    body,
    face: of(facesAt(age, body), random),
    skin: of(Object.keys(rows.skins) as (keyof typeof rows.skins)[], random),
    hair: of(haircuts(body), random),
    hairColour: random() < 0.4 ? "own" : of(Object.keys(rows.hairColours) as (keyof typeof rows.hairColours)[], random),
    eyes: of(Object.keys(rows.eyes) as (keyof typeof rows.eyes)[], random),
    beard: "own",
    glasses: random() < 0.15,
    top: of(plain(tops[body]), random),
    topColour: colour(),
    trousers: of(trousers[body], random),
    trousersColour: colour(),
    costume: "none",
    age,
    cane: false,
    wrapColour: "own",
  });
};
