import plinths from "./plinths.json" with { type: "json" };

/** How high the block of snow under a carving is. */
export const SNOW = 0.45;
export const isCarved = (model: string): boolean => model.startsWith("carved_");
/** How wide and deep the ice at the foot of a carving is; the gate has no block. */
export const plinthOf = (model: string): number[] | null =>
  isCarved(model) ? ((plinths as Record<string, number[]>)[model.slice(7)] ?? null) : null;
