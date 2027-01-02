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
export const ruleOf = (name: string, x: number, y: number): Rule | null =>
  Math.hypot(x - sacred.x, y - sacred.y) < sacred.far ? null : (things[name] ?? null);

export interface Outcome {
  falls: boolean;
  left: number;
}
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
export const wears = (
  { holds, deed }: Pick<Rule, "holds" | "deed">,
  was: Worn | undefined,
  more: number,
  t: number,
): Worn & { falls: boolean } => {
  const had = (was && t - was.t < shots.rests ? was.had : 0) + more;
  return { had, t, falls: holds <= shots.thin && deed !== "lamp" && deed !== "signal" && had > holds };
};
export const mended = (since: number, dx: number, dy: number, look: number): boolean => {
  const far = Math.hypot(dx, dy);
  return (
    since > again.after && (far > again.far || (far > again.behind && dx * Math.cos(look) + dy * Math.sin(look) < 0))
  );
};
