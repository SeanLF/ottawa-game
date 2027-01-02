import plinths from "./snow-plinths.json" with { type: "json" };

export const SNOW = 0.45;
export const isCarved = (model: string): boolean => model.startsWith("carved_");
export const plinthOf = (model: string): number[] | null =>
  isCarved(model) ? ((plinths as Record<string, number[]>)[model.slice(7)] ?? null) : null;
