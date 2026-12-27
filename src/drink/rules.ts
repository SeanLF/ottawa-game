import { z } from "zod";
import { pick } from "../cities/city.ts";
import { STYLES } from "../core/state.ts";
import { suit } from "../shops/rules.ts";
import raw from "./drink.json" with { type: "json" };

const more = z.number().positive(),
  from = z.number().int().positive(),
  text = z.string().min(1),
  beats = z.tuple([more, more]),
  pour = z.strictObject({ says: text, /** In dollars of today. */ price: z.number().int().positive() });
export const table = z
  .strictObject({
    why: text,
    most: from,
    wears: more,
    hours: z.tuple([more, more]),
    door: z.strictObject({ reach: more, faces: more, pace: more }),
    memorial: more,
    pours: z
      .partialRecord(z.enum(STYLES), pour)
      .refine((pours) => STYLES.every((style) => pick(pours, style)), "every city pours something"),
    walk: z.strictObject({ from, each: more, beats }),
    aim: z.strictObject({ from, each: more, beats }),
    steer: z.strictObject({ from, each: more }),
    soft: z.strictObject({ from, each: more }),
    sway: z.strictObject({ from, each: more, beats }),
    stumbles: z.strictObject({ from, every: beats, flies: more, up: more }),
    sleeps: z.strictObject({
      after: more,
      lies: more,
      hours: more,
      far: more,
      coat: z.strictObject({ lasts: more, suit }),
    }),
    drives: z.strictObject({
      from,
      bars: more,
      looks: more,
      pace: more,
      /** How long after the wheel nobody praises him. */ quiet: more,
      also: z.array(text),
    }),
    says: z.strictObject({
      buy: text,
      short: text,
      felt: z.array(text),
      clear: z.strictObject({ title: text, line: text }),
      wakes: z.strictObject({ title: text, bench: text, street: text }),
      home: text,
      stopped: z.strictObject({ title: text, line: text }),
      barred: text,
    }),
  })
  .parse(raw);

/** The drinks in him, and since when the next one wears off. */
export interface Glass {
  had: number;
  since: number;
}
export const SOBER: Glass = { had: 0, since: 0 };
export const passed = (g: Glass, t: number): Glass => {
  const gone = Math.floor((t - g.since) / table.wears);
  return !g.had
    ? SOBER
    : gone < 1
      ? g
      : gone >= g.had
        ? SOBER
        : { had: g.had - gone, since: g.since + gone * table.wears };
};
export const drinks = (g: Glass, t: number): Glass => {
  const now = passed(g, t);
  return { had: Math.min(table.most, now.had + 1), since: now.had ? now.since : t };
};
/** Water, or something to eat. */
export const eats = (g: Glass, t: number): Glass => {
  const now = passed(g, t);
  return now.had > 1 ? { ...now, had: now.had - 1 } : SOBER;
};

/** How many drinks count for something that begins with `from`: 0 before it, 1 at it. */
const over = (had: number, { from }: { from: number }): number => Math.max(0, had - from + 1);
/** Two slow waves that never meet in the same way, between -1 and 1. */
const wanders = (t: number, [a, b]: readonly [number, number]): number =>
  Math.sin((t * 2 * Math.PI) / a) * 0.65 + Math.sin((t * 2 * Math.PI) / b + 1) * 0.35;
/** What his feet add to the side while he walks, as a share of the stick. */
export const drifts = (had: number, t: number): number =>
  over(had, table.walk) * table.walk.each * wanders(t, table.walk.beats);
/** How far his hand has gone from where he aims: aside and up. */
export const aims = (had: number, t: number): [number, number] => {
  const much = over(had, table.aim) * table.aim.each,
    [a, b] = table.aim.beats;
  return [much * wanders(t, [a, b]), much * 0.6 * wanders(t + 11, [b, a])];
};
/** How soft the edges of the picture are, 0 to 1, and how far it leans. */
export const softens = (had: number): number => Math.min(1, over(had, table.soft) * table.soft.each);
export const leans = (had: number, t: number): number =>
  over(had, table.sway) * table.sway.each * wanders(t, table.sway.beats);
/** How late his hands are at the wheel. */
export const lateBy = (had: number): number => (had >= table.steer.from ? had * table.steer.each : 0);
interface Turn {
  t: number;
  side: number;
}
/** What he wanted `by` seconds ago, and the turns that are still to come. */
export const late = (line: readonly Turn[], t: number, side: number, by: number): { line: Turn[]; side: number } => {
  if (by <= 0) return { line: [], side };
  const all = [...line, { t, side }],
    k = all.findLastIndex((w) => w.t <= t - by);
  return { line: k > 0 ? all.slice(k) : all, side: k < 0 ? 0 : all[k].side };
};
/** When he stumbles next; `luck` is 0 to 1. */
export const stumbles = (had: number, t: number, luck: number): number => {
  const [a, b] = table.stumbles.every;
  return had >= table.stumbles.from ? t + a + (b - a) * luck : Infinity;
};

/** The hour at which bars begin to pour. */
export const taps = table.hours[0];
/** A bar pours from late in the morning until two at night. */
export const pours = (hour: number): boolean => {
  const [a, b] = table.hours;
  return (hour >= a && hour < b) || hour + 24 < b;
};
type Front = readonly [ax: number, ay: number, bx: number, by: number, ...rest: unknown[]];
/** How far he is from a front that he stands before and looks at; Infinity for any other. */
export const before = ([ax, ay, bx, by]: Front, { x, y, look }: { x: number; y: number; look: number }): number => {
  const long = Math.hypot(bx - ax, by - ay) || 1,
    ux = (bx - ax) / long,
    uy = (by - ay) / long,
    along = Math.max(0, Math.min(long, (x - ax) * ux + (y - ay) * uy)),
    out = (x - ax) * uy - (y - ay) * ux,
    far = Math.hypot(x - ax - ux * along, y - ay - uy * along);
  return out > 0 && far < table.door.reach && -Math.cos(look) * uy + Math.sin(look) * ux > table.door.faces
    ? far
    : Infinity;
};
/** In the 1890s one drank in the oyster rooms and dining halls, and never in a temperance hotel. */
export const oldBar = (name: string, sort: string): boolean =>
  sort.endsWith("/1890 eating") && !/temperance/i.test(name);

/** Words with gaps. */
export const filled = (says: string, gaps: Readonly<Record<string, string>>): string =>
  says.replace(/\{(\w+)\}/g, (all, k: string) => gaps[k] ?? all);
