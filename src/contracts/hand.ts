export const GUN_IDS = [
  "pistol",
  "sawn",
  "shotgun",
  "fast",
  "rifle",
  "revolver",
  "lever",
  "sling",
  "seeder",
  "edge",
  "pulse",
  "fingergun",
] as const;
export const BLADE_IDS = ["bat", "sword", "axe", "pike", "spade", "glow", "lance"] as const;
export type Hand = "empty" | (typeof GUN_IDS)[number] | (typeof BLADE_IDS)[number];
