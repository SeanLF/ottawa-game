export const KINDS = ["maple", "oak", "linden", "locust", "elm", "birch", "spruce", "willow", "bloom"] as const;
export type Kind = (typeof KINDS)[number];
const SKIRT: Partial<Record<Kind, number>> = { spruce: 0.264 };
export const skirtOf = (type: number, high: number, wide: number) => {
  const s = SKIRT[KINDS[type]];
  return s ? Math.min(high * 1.3 * s, Math.max((high / 1.3) * s, wide)) : 0;
};
export const FRAMES = 8;
export interface Shape {
  high: number;
  wide: number;
  ball: number;
  low: number;
}
export const LOW = ["fern", "meadow", "sedge", "daisy", "pink", "tulip"] as const;
export type Low = (typeof LOW)[number];
export const TILES = [
  "broad",
  "elm",
  "petals",
  "needle",
  "cedar",
  "creeper",
  "plume",
  "reed",
  "heads",
  "dry",
  "twig",
  "leafwall",
  "cedarwall",
  "feather",
] as const;
export const TWIGS = ["linden", "elm", "bloom"] as const;
export const BARK: Record<Kind, string> = {
  maple: "oak",
  oak: "oak",
  linden: "willow",
  locust: "willow",
  elm: "oak",
  birch: "birch",
  spruce: "pine",
  willow: "willow",
  bloom: "willow",
};
export const SHAPES = { round: "oak", upright: "linden", cone: "spruce", weeping: "willow" } as const;
export const FORM: Record<Kind, { shape: keyof typeof SHAPES; wide: number; high: number }> = {
  maple: { shape: "round", wide: 1, high: 1 },
  oak: { shape: "round", wide: 1.06, high: 0.96 },
  linden: { shape: "upright", wide: 1, high: 1 },
  locust: { shape: "upright", wide: 1.06, high: 0.96 },
  elm: { shape: "round", wide: 0.95, high: 1.04 },
  birch: { shape: "upright", wide: 0.9, high: 1.03 },
  spruce: { shape: "cone", wide: 1, high: 1 },
  willow: { shape: "weeping", wide: 1, high: 1 },
  bloom: { shape: "round", wide: 1.05, high: 0.95 },
};
