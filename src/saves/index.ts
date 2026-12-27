import { newId } from "../core/id.ts";
import { left } from "./left.ts";
import {
  added,
  branched,
  begun,
  full,
  GAME,
  limited,
  memorial,
  migrated,
  NAME,
  packed,
  read,
  records,
  root,
  type Save,
  type Shelf,
  unpacked,
} from "./rules.ts";
import { spot, type Store } from "../shell/hand.ts";
import { character, commit, fitted, staged } from "./store.ts";
import { applyGame, type Game } from "../shell/transfer.ts";
import { type Ending, passed } from "../life/rules.ts";

export const TITLE = "title";
interface Sight {
  picture: () => HTMLCanvasElement;
  me: Save["me"];
  place: () => string;
  money: () => string;
}
const WIDE = 640,
  FINE = 0.72,
  ears = new Set<() => void>();
const first = character(),
  tip = newId();
const stored: Record<string, string | null> = {
  saves: localStorage.getItem("saves"),
  games: localStorage.getItem("games"),
  branch: localStorage.getItem("branch"),
  feats: localStorage.getItem("feats"),
  discovered: localStorage.getItem("discovered"),
};
let shelf = migrated({ getItem: (k) => stored[k] ?? null }, first, tip),
  sight: Sight | null = null;
const write = (next: Shelf, changes?: ReadonlyMap<string, string | null>): boolean => {
  try {
    shelf = fitted({ ...next, all: limited(next.all, next.branch.tip) }, (s) => {
      const values = new Map(changes);
      for (const [k, v] of Object.entries(records(s))) values.set(k, v);
      commit(localStorage, values);
    });
  } catch (e) {
    console.warn("no room for this game", String(e));
    return false;
  }
  ears.forEach((f) => {
    f();
  });
  return true;
};
if (stored.games === null || stored.branch === null) write(shelf);
const small = (from: HTMLCanvasElement): string => {
  const to = document.createElement("canvas");
  Object.assign(to, { width: WIDE, height: Math.round((WIDE * 9) / 16) });
  const high = (from.width * 9) / 16;
  to.getContext("2d")?.drawImage(
    from,
    0,
    Math.max(0, (from.height - high) / 2),
    from.width,
    Math.min(high, from.height),
    0,
    0,
    to.width,
    to.height,
  );
  return to.toDataURL("image/jpeg", FINE);
};
/** The game he is in. On the first page the city is not there to ask, so what was kept on leaving it says how it looked. */
const current = (me: Save["me"]): Save => {
  const { game, tip, from } = shelf.branch,
    had = sight ? undefined : shelf.all.find((s) => s.id === tip);
  const { x, y, look, tilt, lift, dream, indoors } = had?.me ?? me;
  return packed(localStorage, {
    game,
    from,
    id: tip,
    auto: true,
    at: Date.now(),
    place: sight?.place() ?? had?.place ?? "",
    money: sight?.money() ?? had?.money ?? "",
    picture: sight ? small(sight.picture()) : (had?.picture ?? ""),
    me: { x, y, look, tilt, lift, dream, indoors },
  });
};
const active = (): Save | undefined => {
  const me =
    sight?.me ?? read(sessionStorage.getItem("me"), spot) ?? shelf.all.find((s) => s.id === shelf.branch.tip)?.me;
  return me && current(me);
};
const currentTip = (): readonly Save[] => {
  const now = active();
  return now ? added(shelf.all, now) : shelf.all;
};
/** The page starts again with what lies in the store now. */
const again = (title = false): void => {
  left.now = true;
  if (title) sessionStorage.setItem(TITLE, "1");
  else sessionStorage.removeItem(TITLE);
  location.reload();
};
/** The frames go on until the page is gone, and some of them write: from here on the store that lasts takes nothing. */
const shut = (): void => {
  left.now = true;
  const { setItem, removeItem } = Storage.prototype;
  Storage.prototype.setItem = function (k, v) {
    if (this !== localStorage) setItem.call(this, k, v);
  };
  Storage.prototype.removeItem = function (k) {
    if (this !== localStorage) removeItem.call(this, k);
  };
};
let before: Save | null = null;
const resume = (next: Shelf, change: (store: Store) => void, one?: Save): void => {
  const local = staged(localStorage, GAME),
    session = staged(sessionStorage, ["me", "view", "game"]),
    was = new Map(session.values);
  change(local);
  if (one) {
    session.setItem("me", JSON.stringify(one.me));
    session.setItem("view", JSON.stringify({ image: one.picture, place: one.place }));
  } else for (const k of ["me", "view"]) session.removeItem(k);
  session.removeItem("game");
  try {
    commit(sessionStorage, session.values);
  } catch (e) {
    console.warn("no room for this game", String(e));
    return;
  }
  if (!write(next, local.values)) {
    commit(sessionStorage, was);
    return;
  }
  shut();
  again();
};
const fresh = (plus: boolean): void => {
  const who = character(shelf.games);
  resume({ all: currentTip(), games: [...shelf.games, who], branch: root(who.id, newId()) }, (store) =>
    begun(store, plus),
  );
};
/** His saved games, in this browser. */
export const saves = {
  current,
  bring: (game: Game, backup: Save): void => {
    const before = new Map(["me", "view", "game"].map((k) => [k, sessionStorage.getItem(k)]));
    left.now = true;
    try {
      sessionStorage.setItem("me", JSON.stringify(game.current.me));
      if (game.current.picture)
        sessionStorage.setItem("view", JSON.stringify({ image: game.current.picture, place: game.current.place }));
      else sessionStorage.removeItem("view");
      sessionStorage.removeItem("game");
      applyGame(localStorage, game, backup);
    } catch (e) {
      for (const [k, v] of before) {
        if (v === null) sessionStorage.removeItem(k);
        else sessionStorage.setItem(k, v);
      }
      left.now = false;
      throw e;
    }
    shut();
    again();
  },
  forget: (keys: readonly string[]): void => {
    left.now = true;
    for (const k of keys) localStorage.removeItem(k);
    shut();
    again(!sight);
  },
  get: (): Shelf => shelf,
  on: (f: () => void) => {
    ears.add(f);
    return () => {
      ears.delete(f);
    };
  },
  /** The city says how it looks from where he stands. */
  sees: (s: Sight): void => {
    sight = s;
  },
  picture: (): string => (sight ? small(sight.picture()) : ""),
  full: () => full(shelf.all),
  save: (): boolean => {
    if (!sight || full(shelf.all)) return false;
    const one = { ...current(sight.me), id: newId(), auto: false };
    return write({ ...shelf, all: added(shelf.all, one), branch: { ...shelf.branch, from: one.id } });
  },
  drop: (id: string): void => {
    write({ ...shelf, all: shelf.all.filter((s) => s.id !== id) });
  },
  rename: (id: string, name: string): boolean =>
    write({ ...shelf, games: shelf.games.map((g) => (g.id === id ? { ...g, name: name.trim().slice(0, NAME) } : g)) }),
  /** The game he is in is kept first, so that a wrong choice costs nothing. */
  load: (one: Save): void => {
    const branch = branched(one, newId()),
      all = one.auto && branch.tip === shelf.branch.tip ? shelf.all : currentTip();
    const next = one.auto ? all : added(all, { ...one, id: branch.tip, from: one.id, at: Date.now(), auto: true });
    resume({ ...shelf, all: next, branch }, (store) => unpacked(store, one), one);
  },
  fresh: (): void => fresh(false),
  plus: (): void => fresh(true),
  /** Trouble begins: this is where he can go back to. */
  marks: (): void => {
    if (sight) before = current(sight.me);
  },
  /** After his death. Whatever he chooses, the moment before the trouble stays among his games. */
  ends: (how: Ending): void => {
    const to = before,
      all = to ? memorial(shelf.all, to) : shelf.all;
    if (how === "return") {
      resume(
        { ...shelf, all },
        (store) => {
          if (to) unpacked(store, to);
        },
        to ? { ...to, picture: "" } : undefined,
      );
      return;
    }
    const who = character(shelf.games);
    resume({ all, games: [...shelf.games, who], branch: root(who.id, newId()) }, (store) => {
      passed(store, how, Date.now());
      store.setItem("feats", '{"met":[]}');
      store.removeItem("discovered");
    });
  },
  /** Out of the city and to the first page, which costs the computer next to nothing. */
  quit: (): void => {
    if (!sight || !write({ ...shelf, all: currentTip() })) return;
    sessionStorage.setItem("me", JSON.stringify(sight.me));
    again(true);
  },
  goOn: (): void => again(),
};
