import { type Rules, rules, wide } from "./pursuit.ts";

export interface Looks {
  ride: string;
  suit: string | null;
}
export interface Search {
  x: number;
  y: number;
  since: number;
  looks: Looks | null;
}
export const NONE: Search = { x: 0, y: 0, since: -Infinity, looks: null };
export const follows = (
  was: Search,
  { x, y, looks }: { x: number; y: number; looks: Looks },
  { seen, knows, t }: { seen: boolean; knows: boolean; t: number },
): Search =>
  seen
    ? { x, y, since: t, looks: { ride: looks.ride, suit: looks.suit ?? was.looks?.suit ?? null } }
    : knows
      ? { ...was, x, y, since: t }
      : was;
export const inside = (
  s: Search,
  him: { x: number; y: number },
  leaves: number,
  t: number,
  r: Rules = rules,
): boolean => Math.hypot(him.x - s.x, him.y - s.y) < wide(s.since, leaves, t, r);
export const changed = ({ looks: was }: Search, now: Looks): number =>
  was ? Number(was.ride !== now.ride) + Number(was.suit !== null && now.suit !== null && was.suit !== now.suit) : 0;
export const notices = (s: Search, now: Looks, { search }: Rules = rules): number => search.notices[changed(s, now)];
export const pace = (
  s: Search,
  him: { x: number; y: number; looks: Looks },
  leaves: number,
  t: number,
  r: Rules = rules,
): number =>
  (inside(s, him, leaves, t, r) ? r.search.inside[Math.max(1, Math.min(leaves, r.search.inside.length)) - 1] : 1) *
  (changed(s, him.looks) ? r.search.other : 1);
