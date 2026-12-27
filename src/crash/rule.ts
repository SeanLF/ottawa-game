import { z } from "zod";
import raw from "./things.json" with { type: "json" };

const amount = z.number().positive(),
  DOES = ["bends", "falls", "breaks"] as const;
const row = z.strictObject({
  holds: amount,
  does: z.enum(DOES),
  deed: z.enum(["sign", "lamp", "signal", "fence", "thing", "mailbox"]),
  sound: z.enum(["metal", "wood", "glass"]),
  spills: z.literal("letters").optional(),
});
/** What stands in the streets and how much it takes: `holds` in kilojoules. What has no row here never gives. */
export const { things, hard, never, sacred, again, shots, windows } = z
  .strictObject({
    sources: z.array(z.string()),
    chosen: z.string(),
    hard: z.record(z.string(), z.number().positive().max(1)),
    never: z.array(z.string()),
    sacred: z.strictObject({ why: z.string(), x: z.number(), y: z.number(), far: amount }),
    again: z.strictObject({ after: amount, far: amount, behind: amount }),
    shots: z.strictObject({ why: z.string(), thin: amount, rests: amount }),
    windows: z.strictObject({
      why: z.string(),
      falls: amount,
      most: amount.int().max(16),
      rammed: amount,
      quiet: amount,
      shards: amount.int(),
      lies: amount,
      rings: z.array(z.string()),
    }),
    things: z.record(z.string(), row),
  })
  .parse(raw);
export type Does = (typeof DOES)[number];
export type Rule = z.infer<typeof row>;
/** Null for what never gives, and for everything round the War Memorial. */
export const ruleOf = (name: string, x: number, y: number): Rule | null =>
  Math.hypot(x - sacred.x, y - sacred.y) < sacred.far ? null : (things[name] ?? null);

export interface Outcome {
  falls: boolean /** The speed he still has, m/s. */;
  left: number;
}
/** Mass in kg, speed in m/s, `share` of the energy that reaches the thing. Over what it holds it gives way and takes that much of the energy; under it nothing happens to it. */
export const meets = (mass: number, speed: number, share: number, holds: number | null): Outcome => {
  const energy = (mass * speed * speed * share) / 2000;
  return holds === null || energy <= holds
    ? { falls: false, left: 0 }
    : { falls: true, left: speed * Math.sqrt(1 - holds / energy) };
};
export interface Worn {
  had: number;
  t: number;
}
/** What a shot or a blow of `more` kilojoules does to a thing that took `was` before. */
export const wears = (
  { holds, deed }: Pick<Rule, "holds" | "deed">,
  was: Worn | undefined,
  more: number,
  t: number,
): Worn & { falls: boolean } => {
  const had = (was && t - was.t < shots.rests ? was.had : 0) + more;
  return { had, t, falls: holds <= shots.thin && deed !== "lamp" && deed !== "signal" && had > holds };
};
/** Whether he has been away long enough for it to stand again: far off, or behind his back. */
export const mended = (since: number, dx: number, dy: number, look: number): boolean => {
  const far = Math.hypot(dx, dy);
  return (
    since > again.after && (far > again.far || (far > again.behind && dx * Math.cos(look) + dy * Math.sin(look) < 0))
  );
};
