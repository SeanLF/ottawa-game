import type { Entry } from "../chrome/entries.ts";
import skills from "../skills/skills.json" with { type: "json" };
import raw from "./costumes.json" with { type: "json" };
import names from "./names.json" with { type: "json" };

const { says } = names,
  { page } = says,
  symbol = "person.fill",
  listed = (...all: Record<string, string>[]): string[] => all.flatMap((one) => Object.values(one));
export const PARTS = ["body", "face", "skin", "hair", "clothes"] as const;
export type Part = (typeof PARTS)[number];
const AT = "part:";
/** The part of the character page that a row of the search leads to, or null. */
export const partOf = (row: string): Part | null =>
  PARTS.find((id) => row === `${AT}${id}` || row.startsWith(`${AT}${id}:`)) ?? null;
const also: Record<Part, string[]> = {
  body: [page.age, page.cane],
  face: [page.eyes, page.beard, page.glasses, ...listed(says.beards)],
  skin: [],
  hair: [page.hairColour, "Haircut", ...listed(says.hairs, says.hairColours)],
  clothes: [page.costumes, page.top, page.bottom, "Costume", "Uniform", ...listed(says.tops, says.trousers)],
};
const both = (name: string | { man: string; woman: string }): string => (typeof name === "string" ? name : name.man);
/** What can be found inside the pages about himself: the parts of his character, each outfit and each skill. */
export const sections: readonly Entry[] = [
  ...PARTS.map((id): Entry => ({ tab: "you", id: `${AT}${id}`, says: says.parts[id], symbol, also: also[id] })),
  ...Object.entries({ ...raw.costumes, ...raw.outfits }).map(
    ([id, one]): Entry => ({ tab: "you", id: `${AT}clothes:${id}`, says: both(one.says), symbol: "jacket.fill" }),
  ),
  ...skills.skills.map((s): Entry => ({ tab: "skills", id: `skill:${s.id}`, says: s.says, symbol: "chart.bar.fill" })),
];
