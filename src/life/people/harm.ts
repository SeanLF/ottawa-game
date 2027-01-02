import { z } from "zod";
import { hard } from "../crashes/damage-rules.ts";
import { weightOf } from "../traffic/vehicle-weight.ts";
import raw from "./harm.json" with { type: "json" };

const amount = z.number().positive(),
  HARMS = ["stumbles", "falls", "hurt", "dead"] as const;
export type Harm = (typeof HARMS)[number];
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
export const energyOf = (ride: string, speed: number): number => {
  const mass = weightOf(ride);
  return (((mass * weighs) / (mass + weighs)) * speed * speed * (hard[ride] ?? hard.walk)) / 2000;
};
export const harmOf = (ride: string, speed: number, frail: boolean, toss: number): Harm => {
  const much = energyOf(ride, speed) * (luck[0] + (luck[1] - luck[0]) * toss) * (frail ? FRAIL : 1);
  return much >= from.dead ? "dead" : much >= from.hurt ? "hurt" : much >= from.falls ? "falls" : "stumbles";
};
export const mild = (harm: Harm, gentle: boolean): Harm => (gentle && harm !== "stumbles" ? "falls" : harm);
export interface Now {
  act: "startle" | "fist" | "struck" | "holds" | "lie" | "wake";
  since: number;
  lies?: true;
  angry?: true;
}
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
export const rises = (since: number, helped: number | null, t: number): boolean =>
  (helped !== null && t - helped > times.helped) || t - since > times.waits;
