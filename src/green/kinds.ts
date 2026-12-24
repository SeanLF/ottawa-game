export const KINDS = ["maple", "oak", "linden", "locust", "elm", "birch", "spruce", "willow", "bloom"] as const;
export type Kind = (typeof KINDS)[number];
export const FRAMES = 8;
export interface Shape { high: number; wide: number; ball: number }
