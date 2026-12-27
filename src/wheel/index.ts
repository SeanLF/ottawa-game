import { pick } from "../cities/city";
import { chosen } from "../you/who";
import { harmless, isYoung, mayFly, mayHold, mayRide, TOO_SMALL } from "../you/young.ts";
import { cheat } from "../core/cheat.ts";
import { learning } from "../chrome/learning.ts";
import { note, see, show } from "../chrome/view";
import { input } from "../core/controls";
import { uni } from "../core/core";
import { waits } from "../taking/custody.ts";
import { calledOf, pictureIdOf, same } from "../taking/garage.ts";
import { shelf } from "../taking/shelf.ts";
import { pictureOf } from "./pictures.ts";
import { emotes } from "../emotes";
import { sky } from "../fly/sky.ts";
import { tempo } from "../games/tempo";
import { jet } from "../planes/jet";
import { barOn } from "../player/arms.ts";
import { KINDS } from "../planes/hull.ts";
import { rows } from "../player/move.ts";
import { taken } from "../player/taken.ts";
import { waiting } from "../rides/needs.ts";
import { offered, taps } from "../seats/places.ts";
import { skies } from "../sky/skies";
import { world } from "../core/world";
import { gameOf } from "../core/state";
import {
  aimed,
  all,
  assigned,
  inUse,
  isOn,
  known,
  pages,
  type Press,
  pressed,
  quicks,
  type Slot,
  slow,
  standIn,
} from "./slots.ts";

/** While he reads, writes or searches, the city waits for him. */
const RESTS = ["sheet", "tell", "find", "sizing"];
const KEEP = "quick",
  SLOW = 0.18,
  STILL = 0.02,
  REACH = 70,
  KEYS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"];
const saved = (): unknown => {
  try {
    return JSON.parse(localStorage.getItem(KEEP) ?? "[]");
  } catch {
    return [];
  }
};
/** The word a slot waits for, such as snow, or null when he can take it now. */
/** Something with a motor, a horse or a big plane, for somebody small. */
const tooSmall = (s: Slot): boolean => {
  const { age } = chosen();
  return (
    isYoung(age) &&
    (s.found !== undefined ||
      (s.set?.ride !== undefined && !mayRide(age, s.set.ride)) ||
      (s.set?.fly !== undefined && !mayFly(age, s.set.fly)))
  );
};
export const barred = (s: Slot): string | null =>
  tooSmall(s)
    ? TOO_SMALL
    : s.hand && s.hand !== "empty"
      ? (waits(uni.uT.value) ?? barOn(world.get().ride, s.hand))
      : season(s);
export const isHeld = (): boolean => waits(uni.uT.value) !== null;
/** The whole line about what he waits for. */
export const wants = (s: Slot): string | null => {
  if (tooSmall(s)) return TOO_SMALL;
  const held = s.hand && s.hand !== "empty" ? waits(uni.uT.value) : null,
    word = barred(s);
  return held ? `Held, ${held}` : word && `Needs ${word.toLowerCase()}`;
};
const season = (s: Slot): string | null => (s.set?.ride ? (waiting(rows, skies().snow)[s.set.ride] ?? null) : null);
/** What he has to take once is there from then on; before that there is nothing of it to see. */
/** Without crime mode nothing that could hurt somebody; a game that he chose himself has its own rules. */
export const peaceful = (hand: string): boolean => {
  const { crime, game } = world.get();
  return crime || game !== "none" || harmless(hand);
};
const here = (s: Slot): boolean =>
  s.hand && !peaceful(s.hand)
    ? false
    : isYoung(chosen().age) && s.hand
      ? mayHold(chosen().age, s.hand) && gameOf(world.get().game).hands === "all"
      : !(gameOf(world.get().game).hands === "none" && s.hand && s.hand !== "empty") &&
        (cheat.on ||
          (known(s, world.get().style, world.get().game) &&
            (!s.found || shelf.has(s.id) || (s.set?.fly === "jet" && jet.now !== null && lit(s)))));
/** The make under him now, if it is one of those he had to take. */
const make = (): string | null => (jet.now ? KINDS[jet.now.kind].says : (taken.now?.model ?? null));
const wheeled = (s: Slot): boolean =>
  (s.set?.ride !== undefined && s.set.ride !== "walk") || (s.found !== undefined && !s.set);
/** Wheel and menu show what he can have in this city at this time of the year. */
export const shows = (s: Slot): boolean => lit(s) || (here(s) && season(s) === null);
export const slotsOf = (page: number): Slot[] => pages[page].slots.filter(shows);
/** What this city has, but at another time of the year. */
export const resting = (page: number): Slot[] => pages[page].slots.filter((s) => here(s) && !shows(s));
/** What drives, flies or floats in this city and he never took: the menu shows its shape and says where it is. */
export const unmet = (s: Slot): boolean => s.found !== undefined && !shows(s);
export const missing = (page: number): Slot[] =>
  pages[page].slots.filter(
    (s) =>
      unmet(s) &&
      !tooSmall(s) &&
      gameOf(world.get().game).hands === "all" &&
      known(s, world.get().style, world.get().game),
  );
/** Its number on the keyboard, 0 for none: what stands in for another has the number of that one. */
export const numberOf = (quick: readonly string[], s: Slot): number => {
  const own = quick.indexOf(s.id);
  if (own >= 0 || !s.instead) return own + 1;
  const it = all.get(s.instead);
  return it && !shows(it) ? quick.indexOf(it.id) + 1 : 0;
};
/** His words for it in this city. */
export const aboutOf = (s: Slot): string => pick(s.told ?? {}, world.get().style) ?? s.about;
/** What it is called there. */
export const nameOf = (s: Slot): string => {
  const own = s.own ?? (shelf.all(s.id).length > 1 ? shelf.of(s.id) : null);
  return (own && calledOf(own)) ?? pick(s.called ?? {}, world.get().style) ?? s.says;
};
export const seenAs = (s: Slot): string | undefined => {
  const own = s.own ?? shelf.of(s.id);
  return (own && pictureOf(pictureIdOf(own))) ?? pictureOf(s.id);
};
/** Every one of a sort by itself, as the menu shows them; the one he used last first. */
export const eachOf = (s: Slot): Slot[] => {
  const has = shelf.all(s.id);
  return has.length > 1 ? has.toReversed().map((own) => ({ ...s, own })) : [s];
};
export const keyOf = (s: Slot): string => (s.own ? `${s.id} ${s.own.model} ${s.own.paint}` : s.id);
/** The next one of the sort that the wheel points at. */
const another = (): void => {
  const now = see("wheel"),
    s = now?.at == null ? null : slotsOf(now.page)[now.at],
    has = s ? shelf.all(s.id) : [];
  if (!now || !s || has.length < 2) return;
  shelf.gains(has[0]);
  show("wheel", { ...now });
};
/** The pages that have something for him here. */
export const open = (page: number): boolean =>
  pages[page].slots.some((s) => shows(s) && !(!world.get().crime && s.hand === "empty"));
export const lit = (s: Slot): boolean =>
  s.own
    ? s.own.model === make() && (jet.now !== null || (taken.now !== null && same(s.own, taken.now)))
    : s.found
      ? s.found.includes(make() ?? "")
      : isOn(
          s,
          { ...world.get(), fly: sky.up ? world.get().fly : null, ride: sky.up ? null : world.get().ride },
          see("hand"),
        );

let last = all.get("pistol"),
  push: [number, number] = [0, 0],
  page = 0,
  over: string | null = null;
const use = (s: Slot): void => {
  if (tooSmall(s)) {
    note({ symbol: "", says: TOO_SMALL });
    return;
  }
  if (barred(s) || !here(s)) return;
  if (s.hand) show("hand", s.hand);
  else if (s.found) {
    if (s.own) shelf.gains(s.own);
    if (!lit(s)) shelf.asks = s.id;
  } else if (s.set?.fly) {
    sky.asks = "up";
    world.set({ ...s.set, ride: "walk" });
  } else if (s.set) {
    if (s.set.ride) sky.asks = "down";
    world.set(s.set);
  } else if (s.move) emotes.start(s.move);
  else if (s.run) input.run(s.run);
  if ((s.hand && s.hand !== "empty") || wheeled(s)) last = s;
};
const away = (s: Slot): void => {
  last = s;
  if (s.hand) show("hand", "empty");
  else world.set({ ride: "walk" });
};
const shut = (): void => {
  show("wheel", null);
  input.layer("thumb", false);
  input.layer("wheel", false);
};
const turn = (by: number): void => {
  const now = see("wheel");
  if (!now) return;
  let to = now.page;
  do to = (to + by + pages.length) % pages.length;
  while (!open(to) && to !== now.page);
  push = [0, 0];
  show("wheel", { ...now, page: to, at: null });
};
const take = (): void => {
  const now = see("wheel");
  shut();
  if (now?.at != null) use(slotsOf(now.page)[now.at]);
};
/** The mouse pushes the wheel as a stick does, from wherever it is. */
export const pushed = (dx: number, dy: number): void => {
  const x = push[0] + dx / REACH,
    y = push[1] - dy / REACH,
    far = Math.max(1, Math.hypot(x, y));
  push = [x / far, y / far];
};
const BUSY = ["map", "find", "tell", "world", "sheet", "menu", "over", "verdict", "cover"],
  RIDES = pages.findIndex(({ slots }) => slots.some((s) => s.set?.ride)),
  SKY = pages.findIndex(({ slots }) => slots.some((s) => s.set?.fly)),
  CITIES = pages.findIndex(({ slots }) => slots.some((s) => s.set?.style)),
  DOES = pages.findIndex(({ slots }) => slots.some((s) => s.move)),
  DONE: Press = { since: Infinity, open: false };
/** The page he used last, unless this city has nothing on it. */
const latest = (): number =>
  open(page)
    ? page
    : Math.max(
        0,
        pages.findIndex((_, n) => open(n)),
      );
const orLatest = (n: number): number => (open(n) ? n : latest());
interface Button {
  action: string;
  press: Press;
  tap: () => void;
  page: () => number /** Held with the right thumb, so the left stick chooses. */;
  thumb: boolean /** The layer it works over all the same. */;
  over?: string;
}
/** With a gun in his hand the same button loads it: Square on a pad, R on a keyboard, as everywhere. */
const loads = (): boolean => see("hand") !== "empty" && input.run("reload") === true;
/** Each button that opens the wheel, what a tap of it does, and the page it opens. */
const buttons: Button[] = [
  {
    action: "wheel",
    thumb: false,
    press: { since: null, open: false },
    page: () => (see("hand") !== "empty" ? 0 : world.get().ride !== "walk" ? RIDES : sky.up ? SKY : latest()),
    tap: () => {
      const now = inUse(world.get(), see("hand"));
      if (now) away(now);
      else if (world.get().ride !== "walk") world.set({ ride: "walk" });
      else {
        const own = last && standIn(last, shows);
        if (own) use(own);
      }
    },
  },
  {
    action: "board",
    thumb: true,
    press: { since: null, open: false },
    page: () => RIDES,
    tap: () => {
      if (input.device() === "mouse" && loads()) return; /** The hand button throws flares there. */
      if (input.layers.includes("dogfight") && input.run("bail") === true) return;
      if (input.run("fare") === true) return;
      if (world.get().ride !== "walk" || learning.on || input.run("take") !== true) input.run("board");
    },
  },
  {
    action: "arms",
    thumb: true,
    press: { since: null, open: false },
    page: () => 0,
    tap: () => {
      if (input.device() === "pad" && loads()) return;
      for (const what of taps(offered)) if (input.run(what) === true) return;
    },
  },
  {
    action: "swap",
    thumb: false,
    over: "map",
    press: { since: null, open: false },
    page: () => CITIES,
    /** One stray tap would take him out of his city, so a tap only says how. */ tap: () => {
      note({ symbol: "building.2.fill", says: "Hold it to choose another Ottawa" }, 2200);
    },
  },
  {
    action: "moves",
    thumb: false,
    press: { since: null, open: false },
    page: () => DOES,
    tap: () => {
      emotes.again();
    },
  },
];
let city = world.get().style,
  played = world.get().game;
/** He got on something that leaves no hand for what he holds. */
const stowed = (): void => {
  const held = see("hand");
  if (held !== "empty" && (!mayHold(chosen().age, held) || !peaceful(held) || barOn(world.get().ride, held)))
    show("hand", "empty");
};
/** He came to a city that does not have what he holds or rides, or the game is over that had it there: he gets what stands in for it, or lets it go. */
const moved = (): void => {
  const { style, ride, fly, game } = world.get();
  if (style === city && game === played) return;
  city = style;
  played = game;
  const held = all.get(see("hand")),
    rode = all.get(ride),
    flew = all.get(fly);
  if (held && !here(held)) show("hand", standIn(held, here)?.hand ?? "empty");
  if (rode && !here(rode)) world.set({ ride: standIn(rode, here)?.set?.ride ?? "walk" });
  if (flew && !here(flew)) world.set({ fly: standIn(flew, here)?.set?.fly ?? "arms" });
};
export const wheel = {
  turn,
  /** On a screen without keys it opens with one tap and stays until the next. */
  open: (): void => {
    push = [0, 0];
    show("wheel", { by: "wheel", page: see("hand") !== "empty" ? 0 : latest(), at: null });
    input.layer("wheel", true);
  },
  shut,
  to: (n: number): void => {
    const now = see("wheel");
    push = [0, 0];
    if (now) show("wheel", { ...now, page: n, at: null });
  },
  /** A tap beside the middle, in shares of the way to the slots, takes what is there. */
  tapped: (dx: number, dy: number): void => {
    const now = see("wheel"),
      at = now && aimed([dx, dy], slotsOf(now.page).length);
    if (!now || at === null) {
      shut();
      return;
    }
    page = now.page;
    show("wheel", { ...now, at });
    take();
  },
  /** A finger that rests there sees what it is, and takes nothing yet. */
  looks: (dx: number, dy: number): void => {
    const now = see("wheel");
    if (!now) return;
    const at = aimed([dx, dy], slotsOf(now.page).length);
    if (at !== now.at) show("wheel", { ...now, at });
  },
  /** The menu takes a thing as the wheel does, and puts away what is in use. */
  choose: (s: Slot): void => {
    if (lit(s) && ((s.hand && s.hand !== "empty") || wheeled(s))) away(s);
    else use(s);
  },
  /** What the menu points at, so that a number key gives it that number. */
  over: (id: string | null): void => {
    over = id;
  },
  /** A click takes it before the button is let go. */
  take: (): void => {
    page = see("wheel")?.page ?? page;
    take();
    for (const b of buttons) if (b.press.open) b.press = DONE;
  },
  step: (): void => {
    moved();
    stowed();
    if (see("sheet") !== "player" && RESTS.some((l) => input.layers.includes(l))) tempo.slow(0, STILL);
    const t = performance.now() / 1000,
      open = BUSY.filter((l) => input.layers.includes(l));
    for (const b of buttons) {
      const busy = open.some((l) => l !== b.over);
      if (!b.press.open && (busy || buttons.some((other) => other.press.open))) {
        if (b.action === "wheel" && !busy && b.press !== DONE && input.device() === "pad" && input.hold("wheel") > 0.3)
          turn(-1);
        b.press = input.hold(b.action) > 0.3 ? DONE : { since: null, open: false };
        continue;
      }
      const { since } = b.press,
        [next, did] = pressed(b.press, input.hold(b.action) > 0.3, t);
      b.press = next;
      if (did === "tap") b.tap();
      if (did === "open") {
        push = [0, 0];
        show("wheel", { by: b.action, page: orLatest(b.page()), at: null });
        input.layer("wheel", true);
        input.layer("thumb", b.thumb);
      }
      if (did === "take" && slow(since, t, see("wheel")?.at ?? null)) {
        shut();
        b.tap();
      } else if (did === "take") {
        page = see("wheel")?.page ?? page;
        take();
      }
    }
    const now = see("wheel");
    if (!now) return;
    tempo.slow(0, SLOW);
    const stick = input.stick("point"),
      at = aimed(Math.hypot(...stick) > 0.2 ? stick : push, slotsOf(now.page).length);
    if (at !== null && at !== now.at) show("wheel", { ...now, at });
  },
};
show("quick", quicks(saved()));
input.on("nextpage", () => turn(1));
input.on("lastpage", () => turn(-1));
input.on("nextmake", another);
input.on("unwheel", () => {
  shut();
  for (const b of buttons) if (b.press.open) b.press = DONE;
});
KEYS.forEach((action, n) =>
  input.on(action, () => {
    const now = see("wheel"),
      quick = see("quick"),
      listed = input.layers.includes("sheet"),
      id = now ? (now.at === null ? null : slotsOf(now.page)[now.at].id) : over;
    if (now || listed) {
      if (id) {
        const next = assigned(quick, n, id);
        show("quick", next);
        localStorage.setItem(KEEP, JSON.stringify(next));
      }
      return;
    }
    const wanted = all.get(quick[n]),
      s = wanted && standIn(wanted, shows);
    if (s) {
      if (wheeled(s) && lit(s)) away(s);
      else use(s);
    }
  }),
);
