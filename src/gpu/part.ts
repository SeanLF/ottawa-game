import looks from "../parts/looks.json" with { type: "json" };

export const FINISHES = ["paint", "metal", "boards", "ashlar", "brick"] as const;
export type Finish = (typeof FINISHES)[number];
const RULES: Readonly<Record<string, Finish>> = {
  brick: "brick",
  ashlar: "ashlar",
  granite: "ashlar",
  masonry: "ashlar",
  rubble: "ashlar",
  boards: "boards",
  concrete: "paint",
  render: "paint",
  metal: "metal",
  steel: "metal",
  silver: "metal",
  bronze: "metal",
  copper: "metal",
  slate: "metal",
};
export const STEPS = (looks as { steps: number }).steps;
export const finishAt = (alpha: number): Finish => {
  const k = Math.floor(alpha * STEPS + 0.03);
  return RULES[looks.looks[k] ?? ""] ?? "paint";
};
export const finishIndices = (finish: Finish): number[] =>
  looks.looks.flatMap((name, k) => ((RULES[name] ?? "paint") === finish ? [k] : []));
