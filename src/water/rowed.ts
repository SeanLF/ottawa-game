import type { Paddled, Stroke } from "./stroke.ts";

export const rowed: { now: { kind: Paddled; stroke: Stroke } | null } = { now: null };
