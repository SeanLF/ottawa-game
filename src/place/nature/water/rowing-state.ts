import type { Paddled, Stroke } from "./paddle-rules.ts";

export const rowed: { now: { kind: Paddled; stroke: Stroke } | null } = { now: null };
