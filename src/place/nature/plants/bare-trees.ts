import rules from "./bare-trees.json" with { type: "json" };

const ALL = 1,
  SORTS = 16,
  DREAM = 1;
export const bare = rules.bare,
  shrubs = rules.shrub;
export const leafless = (cold: number): boolean => cold * bare.slope - bare.spread >= ALL;
export const leavesOf = (count: number, evergreen: boolean, cold: number): number =>
  evergreen || !leafless(cold) ? count : 0;
export const shrubReach = (high: number): number => Math.min(shrubs.reach, shrubs.near + shrubs.high * high);
export const onlyDreamt = (code: number): boolean => Math.floor(code / SORTS) === DREAM;
