import type { Paddled, Stroke } from "./stroke.ts";

/** What he paddles now, and where he is in his stroke. `life.ts` writes it, and whoever draws him reads it. */
export const rowed: { now: { kind: Paddled; stroke: Stroke } | null } = { now: null };
