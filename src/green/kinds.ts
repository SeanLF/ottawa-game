export const KINDS = ["maple", "oak", "linden", "locust", "elm", "birch", "spruce", "willow", "bloom"] as const;
export type Kind = (typeof KINDS)[number];
export const SKIRT: Partial<Record<Kind, number>> = { spruce: 0.264 };
export const skirtOf = (type: number, high: number, wide: number) => { const s = SKIRT[KINDS[type]]; return s ? Math.min(high * 1.3 * s, Math.max(high / 1.3 * s, wide)) : 0; };
export const FRAMES = 8;
export interface Shape { high: number; wide: number; ball: number; low: number }
export const LOW = ["fern", "meadow", "sedge", "daisy", "pink", "tulip"] as const;
export type Low = (typeof LOW)[number];
