import { z } from "zod";
import raw from "./bystanders.json" with { type: "json" };

const DOES = [
    "walks",
    "looks",
    "films",
    "calls",
    "kneels",
    "scolds",
    "blocks",
    "holds",
    "freezes",
    "flees",
    "hides",
  ] as const,
  DANGERS = ["bicycle", "fist", "blade", "gun", "car", "plane"] as const,
  TEMPERS = ["careful", "curious", "helpful", "brave"] as const;
export type Does = (typeof DOES)[number];
export type Danger = (typeof DANGERS)[number];
export type Temper = (typeof TEMPERS)[number];
export type Deed = "accident" | "attack";
const amount = z.number().nonnegative(),
  weights = z.partialRecord(z.enum(DOES), amount),
  row = z.strictObject({
    /** So many do this, if anybody is near enough, whatever their luck says. */ sure: weights,
    careful: weights,
    curious: weights,
    helpful: weights,
    brave: weights,
  }),
  lines = z.array(z.string()).min(1);
/** Who does what when somebody is hurt before his eyes: by his temper, by whether it was an accident or an attack, and by how dangerous it is. */
export const table = z
  .strictObject({
    sources: z.array(z.string()),
    tempers: z.record(z.enum(TEMPERS), amount),
    /** What a ride counts as; all others are a bicycle. */ rides: z.record(z.string(), z.enum(DANGERS)),
    /** From how far away they notice. */ far: z.record(z.enum(DANGERS), amount),
    /** How far everybody runs, whether he saw it or not. */ panics: z.strictObject({
      fist: amount,
      blade: amount,
      gun: amount,
    }),
    most: z.record(z.enum(DOES), amount),
    lasts: z.record(z.enum(DOES), z.tuple([amount, amount])),
    accident: z.partialRecord(z.enum(DANGERS), row),
    attack: z.record(z.enum(DANGERS), row),
    says: z.strictObject({ bicycle: lines, car: lines, attack: lines }),
  })
  .parse(raw);
const toss = (own: number, salt: number): number => {
  const v = Math.sin(own * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
const pick = <T extends string>(all: Partial<Record<T, number>>, luck: number): T | null => {
  const list = Object.entries(all) as [T, number][];
  let left = luck * list.reduce((n, [, w]) => n + w, 0);
  for (const [what, w] of list) if ((left -= w) < 0) return what;
  return list.at(-1)?.[0] ?? null;
};
/** Everybody has one temper and keeps it. */
export const temperOf = (own: number): Temper => pick(table.tempers, toss(own, 3)) ?? "careful";
export const dangerOf = (ride: string): Danger => table.rides[ride] ?? "bicycle";
/** What one person wants to do. `salt` is the deed: the same person does not do the same every time. */
export const wants = (temper: Temper, deed: Deed, danger: Danger, own: number, salt: number): Does => {
  const { sure: _, ...of } = (deed === "accident" ? table.accident[danger] : undefined) ?? table.attack[danger];
  return pick(of[temper], toss(own, salt)) ?? "walks";
};
const INSTEAD: Partial<Record<Does, Does>> = {
  films: "looks",
  kneels: "looks",
  calls: "looks",
  scolds: "looks",
  holds: "blocks",
  blocks: "looks",
  hides: "flees",
  looks: "walks",
};
/** Who does what, the nearest first: nobody does what enough others do already, and what somebody surely does falls to those whose temper fits best. */
export const cast = (
  near: readonly { own: number }[],
  deed: Deed,
  danger: Danger,
  salt: number,
  /** What some do already. */ had: Partial<Record<Does, number>> = {},
): Does[] => {
  const many: Partial<Record<Does, number>> = { ...had },
    room = (d: Does): boolean => (many[d] ?? 0) < table.most[d],
    adds = (d: Does): Does => {
      many[d] = (many[d] ?? 0) + 1;
      return d;
    };
  const out = near.map(({ own }) => {
    let d = wants(temperOf(own), deed, danger, own, salt);
    while (!room(d)) d = INSTEAD[d] ?? "walks";
    return adds(d);
  });
  const { sure } = (deed === "accident" ? table.accident[danger] : undefined) ?? table.attack[danger],
    ORDER: readonly Temper[] = ["helpful", "brave", "curious", "careful"],
    kept = new Set<number>();
  for (const [d, n] of Object.entries(sure) as [Does, number][]) {
    out.forEach((o, k) => {
      if (o === d) kept.add(k);
    });
    for (const temper of ORDER)
      near.forEach(({ own }, k) => {
        if ((many[d] ?? 0) >= n || kept.has(k) || temperOf(own) !== temper) return;
        many[out[k]] = (many[out[k]] ?? 1) - 1;
        out[k] = adds(d);
        kept.add(k);
      });
  }
  return out;
};
export const lastOf = (d: Does, own: number): number => {
  const [a, b] = table.lasts[d];
  return a + (b - a) * toss(own, 9);
};
/** In the 1890s nobody has a telephone in his pocket. */
export const bygone = (d: Does): Does => (d === "films" || d === "calls" ? "looks" : d);
