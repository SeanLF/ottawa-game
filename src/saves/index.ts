import { newId } from "../id.ts";
import { left } from "./left.ts";
import { added, AUTO, begun, full, listed, packed, type Save, unpacked } from "./rules.ts";
import { applyGame, type Game } from "../shell/transfer.ts";

export const TITLE = "title";
interface Sight { picture: () => HTMLCanvasElement; me: Save["me"]; place: () => string; money: () => string }
const KEY = "saves", WIDE = 640, FINE = 0.72, ears = new Set<() => void>();
let all: readonly Save[] = listed(localStorage.getItem(KEY)), sight: Sight | null = null;
const write = (next: readonly Save[]): boolean => {
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch (e) { console.warn("no room for this game", String(e)); return false; }
  all = next;
  ears.forEach((f) => { f(); });
  return true;
};
const small = (from: HTMLCanvasElement): string => {
  const to = document.createElement("canvas");
  Object.assign(to, { width: WIDE, height: Math.round(WIDE * 9 / 16) });
  const high = from.width * 9 / 16;
  to.getContext("2d")?.drawImage(from, 0, Math.max(0, (from.height - high) / 2), from.width, Math.min(high, from.height), 0, 0, to.width, to.height);
  return to.toDataURL("image/jpeg", FINE);
};
const keep = (id: string): boolean => {
  if (!sight) return false;
  const { me } = sight, { x, y, look, tilt, lift, dream, indoors } = me;
  return write(added(all, packed(localStorage, { id, at: Date.now(), place: sight.place(), picture: small(sight.picture()), money: sight.money(), me: { x, y, look, tilt, lift, dream, indoors } })));
};
/** The page starts again with what lies in the store now. */
const again = (title = false): void => {
  left.now = true;
  if (title) sessionStorage.setItem(TITLE, "1"); else sessionStorage.removeItem(TITLE);
  location.reload();
};
/** His saved games, in this browser. */
export const saves = {
  current: (me: Save["me"]): Save => packed(localStorage, { id: AUTO, at: Date.now(), place: sight?.place() ?? "", money: sight?.money() ?? "", picture: sight ? small(sight.picture()) : "", me: { ...me } }),
  bring: (game: Game, backup: Save): void => {
    const before = new Map(["me", "view", "game"].map((k) => [k, sessionStorage.getItem(k)]));
    left.now = true;
    try {
      sessionStorage.setItem("me", JSON.stringify(game.current.me));
      sessionStorage.setItem("view", JSON.stringify({ image: game.current.picture, place: game.current.place }));
      sessionStorage.removeItem("game");
      applyGame(localStorage, game, backup);
    } catch (e) {
      for (const [k, v] of before) { if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); }
      left.now = false; throw e;
    }
    again();
  },
  forget: (keys: readonly string[]): void => { left.now = true; for (const k of keys) localStorage.removeItem(k); again(); },
  get: (): readonly Save[] => all,
  on: (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; },
  /** The city says how it looks from where he stands. */
  sees: (s: Sight): void => { sight = s; },
  picture: (): string => (sight ? small(sight.picture()) : ""),
  full: () => full(all),
  save: (): boolean => !full(all) && keep(newId()),
  drop: (id: string): void => { write(all.filter((s) => s.id !== id)); },
  /** The game he is in is kept first, so that a wrong choice costs nothing. */
  load: (one: Save): void => {
    if (sight && !keep(AUTO)) return;
    unpacked(localStorage, one);
    sessionStorage.setItem("me", JSON.stringify(one.me));
    sessionStorage.setItem("view", JSON.stringify({ image: one.picture, place: one.place }));
    sessionStorage.removeItem("game");
    again();
  },
  fresh: (): void => {
    if (sight && !keep(AUTO)) return;
    begun(localStorage);
    for (const k of ["me", "view", "game"]) sessionStorage.removeItem(k);
    again();
  },
  /** Out of the city and to the first page, which costs the computer next to nothing. */
  quit: (): void => { if (!keep(AUTO) || !sight) return; sessionStorage.setItem("me", JSON.stringify(sight.me)); again(true); },
  goOn: (): void => again(),
};
