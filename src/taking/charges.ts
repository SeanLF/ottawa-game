import { money } from "../purse/rules.ts";
import type { gives } from "./law.ts";
type Deed = keyof typeof gives;
/** What he did since his sheet was last clean, and how often. */
export type Sheet = ReadonlyMap<Deed, number>;
export const BLANK: Sheet = new Map();
/** The deeds of whoever wrecks a plane, by the kinds of planes/hull.ts: the airliner, the one with propellers, the small one and the fighter. */
const PLANES = ["wreckedliner", "wrecked", "wrecked", "wreckedfighter"] as const satisfies readonly Deed[];
export const wreckOf = (kind = 1): (typeof PLANES)[number] => PLANES[kind] ?? "wrecked";
export const wreck = (sheet: Sheet): boolean => PLANES.some((what) => sheet.has(what));
export const charged = (sheet: Sheet, what: Deed): Sheet => {
  const next = new Map(sheet);
  next.delete(what);
  return next.set(what, (sheet.get(what) ?? 0) + 1);
};
const LINES = 4,
  SORRY = 20;
/** Some things have no price; they stand first. */
const NONE = "No price / Sans prix";
/** The second time costs more than the first, and the third more than that. */
export const owed = (fine: number, many: number, again: number): number =>
  Math.round(fine * (many + (again * many * (many - 1)) / 2));
type Rule = {
  fine: number;
  charge: string;
  accuse: string;
  covered?:
    | "all"
    | "once" /** What all of them cost, when each has its own price, and how much of that the insurance pays. */;
  sum?: number;
  pays?: number;
};
const costs = ({ fine, sum }: Rule, many: number, again: number): number => sum ?? owed(fine, many, again);
/** One price for each vehicle. What he did to it on purpose, the insurance does not pay. */
export const summed = (all: readonly { cost: number; meant: boolean }[]): { sum: number; pays: number } => ({
  sum: all.reduce((n, { cost }) => n + cost, 0),
  pays: all.reduce((n, { cost, meant }) => n + (meant ? 0 : cost), 0),
});
/** This deed is the last one again, and not one more. */
export const recalled = (sheet: Sheet, what: Deed): Sheet => {
  const next = new Map(sheet),
    many = next.get(what);
  if (many) {
    next.delete(what);
    next.set(what, many);
  }
  return next;
};
export type Row = {
  says: string /** The same in French. */;
  dit?: string;
  value: string /** A remark, over the whole width. */;
  aside?: boolean;
};
/** What the insurance pays for one kind of deed. It believes in one accident with a person, not in two. */
const paid = ({ fine, covered, sum, pays = 0 }: Rule, many: number, again: number): number =>
  sum !== undefined
    ? pays
    : covered === "all"
      ? owed(fine, many, again)
      : covered === "once"
        ? owed(fine, Math.min(many, 1), again)
        : 0;
/** What is left for him to pay. */
export const due = (
  sheet: Sheet,
  all: Readonly<Record<Deed, Rule>>,
  again: number,
  /** Nobody was insured against himself in the 1890s. */ old = false,
): number =>
  [...sheet].reduce(
    (n, [what, many]) => n + costs(all[what], many, again) - (old ? 0 : paid(all[what], many, again)),
    0,
  );
const MEANT: readonly Deed[] = ["shot", "blow", "mountie", "child"],
  HARMS: readonly Deed[] = ["ran", "shot", "child", "blow", "mountie", "knocked"],
  MANY = 3;
/** So much harm that nobody praises him for getting away with it. */
export const tooMuch = (sheet: Sheet): boolean =>
  sheet.has("killed") ||
  sheet.has("memorial") ||
  sheet.has("jet") ||
  HARMS.reduce((n, what) => n + (sheet.get(what) ?? 0), 0) >= MANY;
/** The bill: the dearest lines first, the rest in one, what the insurance pays, and a little off when he said sorry. Whoever did it on purpose hears what the insurance thinks of it. */
export const bill = (
  sheet: Sheet,
  all: Readonly<Record<Deed, Rule>>,
  again = 0,
  insurance: { pays: readonly [string, string]; refuses: readonly string[] } = {
    pays: ["Insurance", "Assurance"],
    refuses: [],
  },
  {
    regrets = false,
    old = false,
    sent = 0,
  }: {
    regrets?: boolean;
    old?: boolean /** What it costs to send it, in dollars of today: a bill for nothing makes no sense. */;
    sent?: number;
  } = {},
): Row[] => {
  if (!sheet.size) return [];
  const rows = [...sheet]
    .filter(([what]) => what !== "memorial")
    .map(([what, many]) => ({
      says: many > 1 ? `${all[what].charge} × ${many}` : all[what].charge,
      dit: all[what].accuse,
      sum: costs(all[what], many, again),
    }))
    .sort((a, b) => b.sum - a.sum);
  const many = rows.length === LINES + 1 ? rows.length : LINES,
    rest = rows.slice(many),
    left = due(sheet, all, again, old),
    pays = rows.reduce((n, r) => n + r.sum, 0) - left,
    sorry = regrets ? Math.min(SORRY, left) : 0,
    solemn = sheet.has("memorial");
  const meant = MEANT.reduce((n, what) => n + (sheet.get(what) ?? 0), 0) || Math.max(0, (sheet.get("ran") ?? 0) - 1),
    refuses = old ? [] : insurance.refuses;
  const lines: { says: string; dit: string; sum: number | null }[] = [
    ...(solemn ? [{ says: all.memorial.charge, dit: all.memorial.accuse, sum: null }] : []),
    ...rows.slice(0, many),
    ...(rest.length
      ? [{ says: `${rest.length} more`, dit: `${rest.length} autres`, sum: rest.reduce((n, r) => n + r.sum, 0) }]
      : []),
    ...(pays ? [{ says: insurance.pays[0], dit: insurance.pays[1], sum: -pays }] : []),
    ...(sorry ? [{ says: "Said sorry", dit: "Excuses présentées", sum: -sorry }] : []),
    ...(sent ? [{ says: "Sending you this bill", dit: "Envoi de cette facture", sum: sent }] : []),
    { says: "Total", dit: "Total", sum: left - sorry + sent },
  ];
  return [
    ...lines.map(({ says, dit, sum }) => ({ says, dit, value: sum === null ? NONE : money(sum, old) })),
    ...(meant && !solemn && !sheet.has("killed") && refuses.length
      ? [{ says: `${refuses[(meant - 1) % refuses.length]}.`, value: "", aside: true }]
      : []),
  ];
};
