import { z } from "zod";
import { hard } from "../crash/rule.ts";
import { weightOf } from "../traffic/weight.ts";
import raw from "./harm.json" with { type: "json" };

const amount = z.number().positive(),
  HARMS = ["stumbles", "falls", "hurt", "dead"] as const;
export type Harm = (typeof HARMS)[number];
/** What it does to somebody on foot when a ride meets him. */
const parsed = z
  .strictObject({
    sources: z.array(z.string()),
    chosen: z.string(),
    weighs: amount,
    luck: z.tuple([amount, amount]),
    old: amount,
    from: z.strictObject({ falls: amount, hurt: amount, dead: amount }),
    deeds: z.strictObject({
      stumbles: z.literal("bump"),
      falls: z.literal("knocked"),
      hurt: z.literal("ran"),
      dead: z.literal("killed"),
    }),
    times: z.strictObject({
      startles: amount,
      shakes: amount,
      lies: z.tuple([amount, amount]),
      waits: amount,
      helped: amount,
    }),
  })
  .parse(raw);
const { weighs, luck, old: FRAIL, from } = parsed;
export const { deeds, times } = parsed;
/** Kilojoules, by the rule of src/crash: mass, speed, and the share of the energy that reaches what is hit. A car is steel, a person on a bicycle is not. */
export const energyOf = (ride: string, speed: number): number => {
  const mass = weightOf(ride);
  return (((mass * weighs) / (mass + weighs)) * speed * speed * (hard[ride] ?? hard.walk)) / 2000;
};
/** `toss` from 0 to 1 is his luck. */
export const harmOf = (ride: string, speed: number, frail: boolean, toss: number): Harm => {
  const much = energyOf(ride, speed) * (luck[0] + (luck[1] - luck[0]) * toss) * (frail ? FRAIL : 1);
  return much >= from.dead ? "dead" : much >= from.hurt ? "hurt" : much >= from.falls ? "falls" : "stumbles";
};
/** In gentle mode the push stays and the injury does not: at worst he falls and gets up again. */
export const mild = (harm: Harm, gentle: boolean): Harm => (gentle && harm !== "stumbles" ? "falls" : harm);
export interface Now {
  act: "startle" | "fist" | "struck" | "holds" | "lie" | "wake";
  since: number;
  lies?: true /** He shakes his fist at whoever did it. */;
  angry?: true;
}
/** What he does at `t`. `up` is when the hurt one begins to get up, null while he waits for help; `null` means it is over and he goes on. */
export const suffers = (
  harm: Harm,
  since: number,
  own: number,
  up: number | null,
  t: number,
  { struck, wake }: { struck: number; wake: number },
): Now | null => {
  const age = t - since,
    shakes = (at: number): Now | null => (t < at + times.shakes ? { act: "fist", since: at, angry: true } : null);
  if (harm === "stumbles") return age < times.startles ? { act: "startle", since } : shakes(since + times.startles);
  if (age < struck) return { act: "struck", since, lies: true };
  if (harm === "dead") return { act: "lie", since: since + struck, lies: true };
  const rises = harm === "falls" ? since + struck + times.lies[0] + (times.lies[1] - times.lies[0]) * (own % 1) : up;
  if (rises === null || t < rises) return { act: "holds", since: since + struck, lies: true };
  return t < rises + wake ? { act: "wake", since: rises } : harm === "falls" ? shakes(rises + wake) : null;
};
/** When the hurt one gets up: some time after somebody knelt beside him, or by himself when nobody comes. */
export const rises = (since: number, helped: number | null, t: number): boolean =>
  (helped !== null && t - helped > times.helped) || t - since > times.waits;
