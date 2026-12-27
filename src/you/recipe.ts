import { isYoung } from "./young.ts";
import { z } from "zod";
import { WORN } from "../people/clothes.ts";
import wardrobe from "../people/wardrobe.json" with { type: "json" };
import { AGES, ages, type Age, facesAt } from "./ages.ts";
import { type Body, COSTUMES, type Costume, costumeOf, earns, type Outfit, OUTFITS, outfits } from "./costumes.ts";
import rows from "./parts.json" with { type: "json" };
import { FIRST, ids } from "./people.ts";

export type { Body };
/** A colour that was picked, or "own": the one that the thing has in the picture it comes from. */
const picked = <T extends string>(of: Record<T, unknown>) =>
  z.enum(["own", ...(Object.keys(of) as T[])]).catch("own" as never);
/** Who he is, as the choices that he made. Faces, hair, tops and trousers are called after the person of the library they come from. */
const asked = z.object({
  body: z.enum(["woman", "man"]),
  face: z.string(),
  skin: picked(rows.skins),
  hair: z.string(),
  hairColour: picked(rows.hairColours),
  eyes: picked(rows.eyes),
  /** The beard of another face; "own" is what the face has. */ beard: z.enum(["own", ...rows.beards]).catch("own"),
  glasses: z.boolean().catch(false),
  top: z.string(),
  topColour: picked(rows.colours),
  trousers: z.string(),
  trousersColour: picked(rows.colours),
  /** Worn over all of that, in any season. */ costume: z.enum(["none", ...COSTUMES]).catch("none"),
  age: z.enum(AGES).catch("adult"),
  /** Only old people have one. */ cane: z.boolean().catch(false),
  /** Of the cloth on his head: a colour of hair never dyes it. */ wrapColour: picked(rows.colours),
});
export type Recipe = z.infer<typeof asked>;
const { faces, hairs, tops, trousers } = rows as Record<
  "faces" | "hairs" | "tops" | "trousers",
  Record<Body, readonly string[]>
>;
export const choices = { faces, hairs, tops, trousers };
/** What only passers-by have on their heads, on heads that the maker does not offer for it: see people/attire.json. */
const crowd = rows.crowd as Record<Body, readonly string[]>;
/** Clothes that are one piece from the neck to the feet. */
export const isWhole = (top: string): boolean => rows.whole.includes(top);
/** What hides his hair when a cloth or a cap comes with it: all of it, the crown, or nothing. */
export const coverOf = (hair: string): "all" | "crown" | null =>
  (rows.covers as Record<string, "all" | "crown" | undefined>)[hair] ?? null;
/** Whose head is under a cloth that was wound here. */
export const beneath = (hair: string): string => (rows.heads as Record<string, string | undefined>)[hair] ?? hair;
/** The file with his pieces. A shape that was made again has a new name, for what is live is never written over. */
export const fileOf = (id: string): string =>
  `${rows.files}-${(rows.anew as Record<string, string | undefined>)[id] ?? id}.glb`;
/** In whose boots he goes in winter with these trousers: a kurta comes with sandals. */
export const shodAs = (trousers: string): string =>
  (rows.shod as Record<string, string | undefined>)[trousers] ?? trousers;
/** Whose arms he sees before him in this top. */
export const armsIn = (top: string): string => (rows.arms as Record<string, string | undefined>)[top] ?? top;
/** What a hairdresser can do for him. */
export const haircuts = (body: Body): readonly string[] => hairs[body].filter((id) => !coverOf(id));
/** Shirt and trousers of one cloth, so one colour dyes both. */
const isRobe = (top: string): boolean => rows.robes.includes(top);
const known = (of: readonly string[], id: string): string => (of.includes(id) ? id : of[0]);
/** The same choices, with everything that does not go on this body, or is no longer there, replaced by what does. So every recipe can be drawn. */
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
/** The outfit put on, and which one he has on now. */
export const outfitted = (r: Recipe, id: Outfit): Recipe =>
  asked.parse({ ...r, ...outfits[id][r.body], costume: "none" });
export const outfitOf = (r: Recipe): Outfit | null =>
  r.costume === "none"
    ? (OUTFITS.find((id) => Object.entries(outfits[id][r.body]).every(([k, v]) => r[k as keyof Recipe] === v)) ?? null)
    : null;
/** What he wears once he has earned something new, or null when nothing among it can be worn. */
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
/** The other body with the same skin, colours, eyes and glasses, in what that body had on before. */
export const bodied = (r: Recipe, body: Body, had?: Recipe): Recipe =>
  settled({
    ...r,
    ...(had && { face: had.face, hair: had.hair, top: had.top, trousers: had.trousers, beard: had.beard }),
    body,
  });
/** The same person at another age. A face of that age, and grey hair, only when he has none yet; `had` is how he was at that age before. */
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
/** Somebody of the library just as he is there. */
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
/** What is saved. Before there were recipes it was the name of one of the eight, and they are the same people as then. */
export const recipe = z.union([z.enum(ids).transform(ready), asked.transform(settled)]).default(() => ready(FIRST));
export const keyOf = (r: Recipe): string => Object.values(r).join(" ");
/** Whom the recipe comes to when nothing is changed: he has a mesh, coats and a place in the crowd already, and is drawn from those. Null for a mixture. */
export const pure = (r: Recipe): string | null =>
  ages[r.age].young
    ? r.face
    : r.face in wardrobe.people && keyOf({ ...r, age: "adult", cane: false }) === keyOf(ready(r.face))
      ? r.face
      : null;
const coats = rows.coats as Record<string, string>;
/** The costume that he has on, or null in his own clothes. Its hat stays at home when his head is covered already. */
export const worn = (r: Recipe): Costume | null => {
  if (r.costume === "none") return null;
  const own = costumeOf(r.costume, r.body),
    [coat, accent, leather, on] = own.wear;
  return coverOf(r.hair) ? { ...own, hat: false, wear: [coat, accent, leather, on & ~(WORN.hat | WORN.scarf)] } : own;
};
/** Who of the library has the winter coat, the clothes of the 1890s and the sleeves that go with this top. */
export const tailor = (r: Recipe): string =>
  ages[r.age].young ? r.face : (worn(r)?.person ?? pure(r) ?? coats[r.top] ?? r.top);
const of = <T>(list: readonly T[], random: () => number): T =>
  list[Math.min(list.length - 1, Math.floor(random() * list.length))];
/** Somebody by chance: any face, a hair colour that people have, and clothes in their own colours about half of the time. A headscarf, a cap and robes are put on by choice and never by chance. */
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
