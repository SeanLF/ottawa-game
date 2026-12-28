export const openWater = (season: number, at: number | null, level: number | null): number | null =>
  season >= 0.5 || at === null || (level ?? at) >= at + 1 ? null : at;
