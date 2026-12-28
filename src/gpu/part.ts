import looks from "../parts/looks.json" with { type: "json" };
import table from "./openings.json" with { type: "json" };

export interface Opening {
  every: number;
  storey?: number;
  half: number;
  share: number;
  sill: number;
  head: number;
  cells: number;
  top?: "round" | "pointed";
  trim?: number;
  glass?: number;
}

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
export const LOOKS: readonly string[] = looks.looks;
const STYLES = 8,
  ROWS = table.looks as Readonly<Record<string, Opening>>,
  MADE: readonly Finish[] = ["ashlar", "brick", "boards", "ashlar"],
  BY_MADE = ["hall", "belfry", "rows", "arches", "slits", "ribbons", "masonry"],
  STONY = ["windowed", "storeys", "strip", "lancet", "arch", "court", "terrace"];
const splitOf = (id: number): { name: string; style: number } => ({
  name: LOOKS[Math.floor(id / STYLES)] ?? "",
  style: id % STYLES,
});
export const rowOf = (id: number): Opening | undefined => {
  const { name, style } = splitOf(id),
    base = BY_MADE.includes(name) ? style - (style % 4) : style;
  return ROWS[`${name}:${base}`] ?? ROWS[name];
};
export const finishOf = (id: number): Finish => {
  const { name, style } = splitOf(id);
  if (BY_MADE.includes(name)) return MADE[style % 4];
  return STONY.includes(name) ? "ashlar" : (RULES[name] ?? "paint");
};
export const finishAt = (alpha: number): Finish => finishOf(Math.round(alpha * STEPS * STYLES));
