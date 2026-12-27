/** What stands over the city, and when. Each part has its own row in Comfort. */
export const WAYS = ["needed", "always", "never"] as const;
export type Way = (typeof WAYS)[number];
/** Seconds a part stays after it changed. */
export const STAYS = { health: 4, money: 6, song: 9 };
/** `rests`: it has nothing to tell, such as full health. `peek`: he holds the wheel open, which shows everything for a moment. */
export interface Facts {
  since: number;
  stays: number;
  rests: boolean;
  peek: boolean;
}
export const seenNow = (way: Way, { since, stays, rests, peek }: Facts): boolean =>
  way === "always" || (way === "needed" && (peek || !rests || since < stays));
/** Green, then orange, then red. */
export const toneOf = (left: number, of: number): string =>
  left / of > 0.5 ? "#34c759" : left / of > 0.25 ? "#ff9f0a" : "#ff453a";
