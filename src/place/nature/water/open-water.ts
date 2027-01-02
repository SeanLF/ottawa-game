export const openWater = (season: number, wet: () => number | null, level: () => number | null): number | null => {
  if (season >= 0.5) return null;
  const at = wet();
  return at !== null && (level() ?? at) < at + 1 ? at : null;
};
