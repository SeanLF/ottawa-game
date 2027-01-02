export const STYLES = ["today", "solarpunk", "cyberpunk", "old", "nordic"] as const;
export type CityId = (typeof STYLES)[number];
