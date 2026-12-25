import { money } from "../purse/rules.ts";
import type { gives } from "./law.ts";
type Deed = keyof typeof gives;
/** What he did since his sheet was last clean, and how often. */
export type Sheet = ReadonlyMap<Deed, number>;
export const BLANK: Sheet = new Map();
export const charged = (sheet: Sheet, what: Deed): Sheet => { const next = new Map(sheet); next.delete(what); return next.set(what, (sheet.get(what) ?? 0) + 1); };
const LINES = 4, SORRY = 20;
/** Some things have no price; they stand first. */
const NONE = "No price / Sans prix";
/** The second time costs more than the first, and the third more than that. */
export const owed = (fine: number, many: number, again: number): number => Math.round(fine * (many + again * many * (many - 1) / 2));
type Rule = { fine: number; charge: string; accuse: string; covered?: "all" | "once" };
export type Row = { says: string; /** The same in French. */ dit?: string; value: string; /** A remark, over the whole width. */ aside?: boolean };
/** What the insurance pays for one kind of deed. It believes in one accident with a person, not in two. */
export const paid = ({ fine, covered }: Rule, many: number, again: number): number => (covered === "all" ? owed(fine, many, again) : covered === "once" ? owed(fine, Math.min(many, 1), again) : 0);
/** What is left for him to pay. */
export const due = (sheet: Sheet, all: Readonly<Record<Deed, Rule>>, again: number, /** Nobody was insured against himself in the 1890s. */ old = false): number => [...sheet].reduce((n, [what, many]) => n + owed(all[what].fine, many, again) - (old ? 0 : paid(all[what], many, again)), 0);
const MEANT: readonly Deed[] = ["shot", "blow", "mountie"];
/** The bill: the dearest lines first, the rest in one, what the insurance pays, and a little off when he said sorry. Whoever did it on purpose hears what the insurance thinks of it. */
export const bill = (sheet: Sheet, all: Readonly<Record<Deed, Rule>>, again = 0, insurance: { pays: readonly [string, string]; refuses: readonly string[] } = { pays: ["Insurance", "Assurance"], refuses: [] }, { regrets = false, old = false, sent = 0 }: { regrets?: boolean; old?: boolean; /** What it costs to send it, in dollars of today: a bill for nothing makes no sense. */ sent?: number } = {}): Row[] => {
  if (!sheet.size) return [];
  const rows = [...sheet].filter(([what]) => what !== "memorial").map(([what, many]) => ({ says: many > 1 ? `${all[what].charge} × ${many}` : all[what].charge, dit: all[what].accuse, sum: owed(all[what].fine, many, again) })).sort((a, b) => b.sum - a.sum);
  const many = rows.length === LINES + 1 ? rows.length : LINES, rest = rows.slice(many), left = due(sheet, all, again, old), pays = rows.reduce((n, r) => n + r.sum, 0) - left, sorry = regrets ? Math.min(SORRY, left) : 0, solemn = sheet.has("memorial");
  const meant = MEANT.reduce((n, what) => n + (sheet.get(what) ?? 0), 0) || Math.max(0, (sheet.get("ran") ?? 0) - 1), refuses = old ? [] : insurance.refuses;
  const lines: { says: string; dit: string; sum: number | null }[] = [...(solemn ? [{ says: all.memorial.charge, dit: all.memorial.accuse, sum: null }] : []), ...rows.slice(0, many), ...(rest.length ? [{ says: `${rest.length} more`, dit: `${rest.length} autres`, sum: rest.reduce((n, r) => n + r.sum, 0) }] : []), ...(pays ? [{ says: insurance.pays[0], dit: insurance.pays[1], sum: -pays }] : []), ...(sorry ? [{ says: "Said sorry", dit: "Excuses présentées", sum: -sorry }] : []), ...(sent ? [{ says: "Sending you this bill", dit: "Envoi de cette facture", sum: sent }] : []), { says: "Total", dit: "Total", sum: left - sorry + sent }];
  return [...lines.map(({ says, dit, sum }) => ({ says, dit, value: sum === null ? NONE : money(sum, old) })), ...(meant && !solemn && !sheet.has("killed") && refuses.length ? [{ says: `${refuses[(meant - 1) % refuses.length]}.`, value: "", aside: true }] : [])];
};
