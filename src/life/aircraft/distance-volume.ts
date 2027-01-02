const HEAR = 2600,
  LOUD = 0.05;
export const quiet = (away: number): number => LOUD * Math.max(0, 1 - away / HEAR) ** 2;
