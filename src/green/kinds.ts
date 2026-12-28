export const KINDS = ["maple", "oak", "linden", "locust", "elm", "birch", "spruce", "willow", "bloom"] as const;
export type Kind = (typeof KINDS)[number];
const SKIRT: Partial<Record<Kind, number>> = { spruce: 0.264 };
export const skirtOf = (type: number, high: number, wide: number) => {
  const s = SKIRT[KINDS[type]];
  return s ? Math.min(high * 1.3 * s, Math.max((high / 1.3) * s, wide)) : 0;
};
export const SHRUBS = [
  "shrub",
  "lilac",
  "dogwood",
  "column",
  "mound",
  "cedar",
  "box",
  "plume",
  "reed",
  "bloom",
  "cover",
  "climber",
  "sapling",
  "willow",
  "planter",
  "spruce",
] as const;
export type Shrub = (typeof SHRUBS)[number];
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
