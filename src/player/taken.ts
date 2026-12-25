import type { Vehicle } from "./move.ts";

export interface Mount { ride: Vehicle; model: string; paint: string }
/** How much his ride has suffered, 0 to 100. */
export const worn = { now: 0 };
/** Somebody else's ride under him now, and the one within reach, so that it is loaded before he takes it. */
export const taken: { now: Mount | null; near: Mount | null } = { now: null, near: null };
export const nameOf = ({ ride, model }: Mount): string => `${ride} ${model}`;
