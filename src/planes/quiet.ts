const HEAR = 2600,
  LOUD = 0.05;
/** How loud a plane is by its distance: nothing beyond 2.6 km, never more than a soft rumble. */
export const quiet = (away: number): number => LOUD * Math.max(0, 1 - away / HEAR) ** 2;
