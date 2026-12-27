export const WAYS = ["needed", "always", "never"] as const;
export type Way = (typeof WAYS)[number];
export const STAYS = { health: 4, money: 6, song: 9 };
export interface Facts {
  since: number;
  stays: number;
  rests: boolean;
  peek: boolean;
}
export const seenNow = (way: Way, { since, stays, rests, peek }: Facts): boolean =>
  way === "always" || (way === "needed" && (peek || !rests || since < stays));
export const toneOf = (left: number, of: number): string =>
  left / of > 0.5 ? "#34c759" : left / of > 0.25 ? "#ff9f0a" : "#ff453a";
