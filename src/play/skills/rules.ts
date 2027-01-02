import { z } from "zod";
import { type Event, WHAT, type What } from "../../base/core/game-events.ts";
import raw from "./skills.json" with { type: "json" };

const amount = z.number().positive(),
  GAINS = ["pace", "turn", "jump", "steady", "reach", "quiet", "tough", "heals"] as const;
export type Gain = (typeof GAINS)[number];
const deed = z.strictObject({
  event: z.enum(Object.keys(WHAT) as [What, ...What[]]),
  kinds: z.array(z.string().min(1)).min(1).optional(),
  points: amount,
  fresh: amount,
});
const skill = z.strictObject({
  id: z.string().regex(/^[a-z]+$/),
  says: z.string().min(1).max(14),
  symbol: z.string().min(1),
  how: z.string().min(1).max(70),
  deeds: z.array(deed).min(1),
  gains: z.array(z.strictObject({ what: z.enum(GAINS), each: amount, says: z.string().min(1) })),
  lines: z.record(z.string(), z.string().min(1).max(100)),
});
export const table = z
  .strictObject({
    first: amount,
    growth: z.number().min(1),
    most: z.number().int().positive(),
    cell: amount,
    renews: amount,
    skills: z.array(skill).min(1),
  })
  .parse(raw);
export type Skill = (typeof table.skills)[number];
export type Points = Readonly<Record<string, number>>;
export type Worn = ReadonlyMap<string, { done: number; at: number }>;
export interface Place {
  x: number;
  y: number;
  t: number;
}

export const level = (points: number): { at: number; share: number } => {
  let at = 0,
    cost = table.first,
    left = points;
  while (at < table.most && left >= cost) {
    left -= cost;
    cost *= table.growth;
    at += 1;
  }
  return { at, share: at === table.most ? 1 : left / cost };
};
export const learned = (
  points: Points,
  worn: Worn,
  { what, kind, much }: Event,
  { x, y, t }: Place,
): { points: Points; worn: Worn; ups: { skill: Skill; at: number }[] } => {
  const ups: { skill: Skill; at: number }[] = [];
  let next = points,
    tired = worn;
  for (const one of table.skills)
    for (const { event, kinds, points: pays, fresh } of one.deeds) {
      if (event !== what || (kinds && !kinds.includes(kind)) || !(much > 0)) continue;
      const spot = `${one.id} ${event} ${Math.floor(x / table.cell)} ${Math.floor(y / table.cell)}`,
        was = tired.get(spot),
        before = was ? was.done * 0.5 ** (Math.max(0, t - was.at) / table.renews) : 0;
      const had = next[one.id] ?? 0,
        now = had + pays * fresh * (Math.exp(-before / fresh) - Math.exp(-(before + much) / fresh)),
        at = level(now).at;
      next = { ...next, [one.id]: now };
      tired = new Map(tired).set(spot, { done: before + much, at: t });
      if (at > level(had).at) ups.push({ skill: one, at });
    }
  return { points: next, worn: tired, ups };
};
export const grown = (points: Points, id: string, what: Gain): number =>
  1 +
  (table.skills.find((s) => s.id === id)?.gains.find((g) => g.what === what)?.each ?? 0) * level(points[id] ?? 0).at;
export const given = ({ gains }: Skill, at: number): string => {
  const said = gains
    .map((g) => `${Math.round(g.each * at * 100)}% ${/^(steadier|faster|less)/.test(g.says) ? "" : "more "}${g.says}`)
    .join(", ");
  return said ? `${said}.` : "No use at all.";
};
export const skillOf = (ride: string): string | undefined =>
  table.skills.find((s) => s.deeds.some((d) => d.event === "rode" && d.kinds?.includes(ride)))?.id;
export const most = (a: Points, b: Points): Points =>
  Object.fromEntries(
    [...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, Math.max(a[k] ?? 0, b[k] ?? 0)]),
  );
