import { z } from "zod";
import raw from "./things.json" with { type: "json" };

const amount = z.number().positive(), DOES = ["bends", "falls", "breaks"] as const;
const row = z.strictObject({ holds: amount, does: z.enum(DOES), deed: z.enum(["sign", "lamp", "signal", "fence", "thing"]), sound: z.enum(["metal", "wood", "glass"]) });
/** What stands in the streets and how much it takes: `holds` in kilojoules. What has no row here never gives. */
export const { things, hard, never, sacred, again } = z.strictObject({ sources: z.array(z.string()), chosen: z.string(), hard: z.record(z.string(), z.number().positive().max(1)), never: z.array(z.string()), sacred: z.strictObject({ why: z.string(), x: z.number(), y: z.number(), far: amount }), again: z.strictObject({ after: amount, far: amount, behind: amount }), things: z.record(z.string(), row) }).parse(raw);
export type Does = (typeof DOES)[number];
export type Deed = z.infer<typeof row>["deed"];
export type Rule = z.infer<typeof row>;
/** Null for what never gives, and for everything round the War Memorial. */
export const ruleOf = (name: string, x: number, y: number): Rule | null => (Math.hypot(x - sacred.x, y - sacred.y) < sacred.far ? null : things[name] ?? null);

export interface Outcome { falls: boolean; /** The speed he still has, m/s. */ left: number }
/** Mass in kg, speed in m/s, `share` of the energy that reaches the thing. Over what it holds it gives way and takes that much of the energy; under it nothing happens to it. */
export const meets = (mass: number, speed: number, share: number, holds: number | null): Outcome => {
  const energy = (mass * speed * speed * share) / 2000;
  return holds === null || energy <= holds ? { falls: false, left: 0 } : { falls: true, left: speed * Math.sqrt(1 - holds / energy) };
};
/** Whether he has been away long enough for it to stand again: far off, or behind his back. */
export const mended = (since: number, dx: number, dy: number, look: number): boolean => { const far = Math.hypot(dx, dy); return since > again.after && (far > again.far || (far > again.behind && dx * Math.cos(look) + dy * Math.sin(look) < 0)); };
