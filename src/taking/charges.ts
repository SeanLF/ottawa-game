import type { gives } from "./law.ts";
type Deed = keyof typeof gives;
/** What he did since his sheet was last clean, and how often. */
export type Sheet = ReadonlyMap<Deed, number>;
export const BLANK: Sheet = new Map();
export const charged = (sheet: Sheet, what: Deed): Sheet => new Map(sheet).set(what, (sheet.get(what) ?? 0) + 1);
const LINES = 4, SORRY = 20, money = (n: number): string => `${n < 0 ? "−" : ""}$${Math.abs(n).toLocaleString("en-CA")}`;
/** Some things have no price; they stand first. */
const NONE = "No price";
/** The second time costs more than the first, and the third more than that. */
export const owed = (fine: number, many: number, again: number): number => Math.round(fine * (many + again * many * (many - 1) / 2));
/** The bill: the dearest lines first, the rest in one, and a little off because he said sorry. */
export const bill = (sheet: Sheet, all: Readonly<Record<Deed, { fine: number; charge: string }>>, again = 0): { says: string; value: string }[] => {
  const rows = [...sheet].filter(([what]) => what !== "memorial").map(([what, many]) => ({ says: many > 1 ? `${all[what].charge} × ${many}` : all[what].charge, sum: owed(all[what].fine, many, again) })).sort((a, b) => b.sum - a.sum), rest = rows.slice(LINES), sum = rows.reduce((n, r) => n + r.sum, 0);
  if (!sheet.size) return [];
  return [...(sheet.has("memorial") ? [{ says: all.memorial.charge, sum: null }] : []), ...rows.slice(0, LINES), ...(rest.length ? [{ says: `${rest.length} more`, sum: rest.reduce((n, r) => n + r.sum, 0) }] : []), { says: "Said sorry", sum: -SORRY }, { says: "To pay", sum: Math.max(0, sum - SORRY) }].map(({ says, sum: n }) => ({ says, value: n === null ? NONE : money(n) }));
};
