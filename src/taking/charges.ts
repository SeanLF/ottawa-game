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
type Rule = { fine: number; charge: string; covered?: "all" | "once" };
export type Row = { says: string; value: string; /** A remark, over the whole width. */ aside?: boolean };
/** What the insurance pays for one kind of deed. It believes in one accident with a person, not in two. */
export const paid = ({ fine, covered }: Rule, many: number, again: number): number => (covered === "all" ? owed(fine, many, again) : covered === "once" ? owed(fine, Math.min(many, 1), again) : 0);
/** What is left for him to pay. */
export const due = (sheet: Sheet, all: Readonly<Record<Deed, Rule>>, again: number): number => [...sheet].reduce((n, [what, many]) => n + owed(all[what].fine, many, again) - paid(all[what], many, again), 0);
const MEANT: readonly Deed[] = ["shot", "blow", "mountie"];
/** The bill: the dearest lines first, the rest in one, what the insurance pays, and a little off when he said sorry. Whoever did it on purpose hears what the insurance thinks of it. */
export const bill = (sheet: Sheet, all: Readonly<Record<Deed, Rule>>, again = 0, insurance: { pays: string; refuses: readonly string[] } = { pays: "Insurance", refuses: [] }, regrets = false): Row[] => {
  if (!sheet.size) return [];
  const rows = [...sheet].filter(([what]) => what !== "memorial").map(([what, many]) => ({ says: many > 1 ? `${all[what].charge} × ${many}` : all[what].charge, sum: owed(all[what].fine, many, again) })).sort((a, b) => b.sum - a.sum);
  const rest = rows.slice(LINES), left = due(sheet, all, again), pays = rows.reduce((n, r) => n + r.sum, 0) - left, sorry = regrets ? Math.min(SORRY, left) : 0, solemn = sheet.has("memorial");
  const meant = MEANT.reduce((n, what) => n + (sheet.get(what) ?? 0), 0) || Math.max(0, (sheet.get("ran") ?? 0) - 1), { refuses } = insurance;
  const lines: { says: string; sum: number | null }[] = [...(solemn ? [{ says: all.memorial.charge, sum: null }] : []), ...rows.slice(0, LINES), ...(rest.length ? [{ says: `${rest.length} more`, sum: rest.reduce((n, r) => n + r.sum, 0) }] : []), ...(pays ? [{ says: insurance.pays, sum: -pays }] : []), ...(sorry ? [{ says: "Said sorry", sum: -sorry }] : []), { says: "To pay", sum: left - sorry }];
  return [...lines.map(({ says, sum }) => ({ says, value: sum === null ? NONE : money(sum) })), ...(meant && !solemn && refuses.length ? [{ says: `${refuses[(meant - 1) % refuses.length]}.`, value: "", aside: true }] : [])];
};
