import { presses } from "./pressed.ts";
import type { Hand } from "../wheel/slots.ts";
import { createStateStore } from "@json-render/core";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { type Control, type Device, input } from "../core/controls";
import { type Family, logos } from "../controls/family.ts";
import type { Board } from "../games/board";
import type { Duelling } from "./duel";
import { type Hint, tell } from "./guide.ts";
import type { List, Station, Mode } from "../sound/songs.ts";
import type { Tab } from "./tabs.ts";
import { post } from "./toasts.ts";

export type MapSize = "small" | "near" | "large";
export type StatsSize = "off" | "small" | "large";
export { type Link, type Tab, TABS } from "./tabs.ts";
/** The tabs of the menu, and `world`, the small panel at the sun with the city in view beside it. */
export type SheetName = "none" | "world" | /** The small panel of the music. */ "player" | "shop" | Tab;
export interface Notice {
  symbol: string;
  says: string;
  action?: string;
  accept?: () => void /** What another key would do here. */;
  other?: { says: string; action: string };
}
export interface Radio {
  song: { id: string; title: string; author: string; list: List } | null;
  station: Station;
  on: boolean;
  since: number;
  loved: readonly string[];
  never: readonly string[] /** The live station that he is tuning in, and those that did not answer. */;
  tuning: string | null;
  dead: readonly string[] /** The quick player while it is open, the live station it stands on, and how often he has opened it. */;
  dial: Mode | null;
  aimed: string;
  dials: number;
}
export type Leaf =
  "" | "load" | "credits" | `credits ${string}` | "about" | "privacy" | "you" | "data" | "export" | "import";
export interface View {
  game: Board | null /** The fight in the air. */;
  duel: Duelling | null;
  dream: number;
  device: Device;
  family: Family;
  touchpad: boolean;
  keys: readonly Control[];
  map: MapSize;
  held: boolean;
  floor: number | null;
  floors: number[];
  sheet: SheetName /** What to stand on in the tab. */;
  about: string /** The page behind the first tab. */;
  page: Leaf;
  row: string;
  tab: "desk" | "pad";
  stats: StatsSize;
  place: string /** The number on the speed limit sign, 0 without one, and whether he is faster. */;
  limit: number;
  over: boolean /** Which hint the guide shows now. */;
  step: string;
  hint: Hint | null;
  sizing: boolean;
  notice: Notice;
  told: boolean /** The health of his meals that he has not needed yet. */;
  fed: number;
  finding: boolean;
  telling: boolean /** The browser still keeps the page silent. */;
  mute: boolean /** What plays, and which station he listens to. `since` counts every change, so the player shows itself again. */;
  radio: Radio;
  ready: boolean;
  named: boolean;
  broken: boolean;
  drawn: boolean;
  hand: Hand;
  wheel: { /** The button that holds it open. */ by: string; page: number; at: number | null } | null;
  quick: readonly string[];
}
const start: View = {
  game: null,
  duel: null,
  dream: 0,
  device: input.device(),
  family: input.family(),
  touchpad: false,
  keys: input.active,
  map: "small",
  held: false,
  floor: null,
  floors: [],
  sheet: "none",
  about: "",
  page: "",
  row: "",
  tab: "desk",
  stats: "off",
  place: "",
  limit: 0,
  over: false,
  step: "",
  hint: null,
  sizing: false,
  notice: { symbol: "", says: "" },
  told: false,
  fed: 0,
  finding: false,
  telling: false,
  mute: false,
  radio: {
    song: null,
    station: "fits",
    on: true,
    since: 0,
    loved: [],
    never: [],
    tuning: null,
    dead: [],
    dial: null,
    aimed: "",
    dials: 0,
  },
  ready: false,
  named: false,
  broken: false,
  drawn: false,
  hand: "empty",
  wheel: null,
  quick: [],
};
export const store = createStateStore({ ...start });
export const see = <K extends keyof View>(k: K) => store.get(`/${k}`) as View[K];
export const show = <K extends keyof View>(k: K, v: View[K]) => store.set(`/${k}`, v);
export const useView = <K extends keyof View>(k: K) => useSyncExternalStore(store.subscribe, () => see(k));
const HOLD = 2500;
const inHand = (): Notice =>
  ({
    mouse: { symbol: "keyboard", says: input.mice() ? "Keyboard and mouse" : "Keyboard" },
    touch: { symbol: "hand.tap", says: "Touch" },
    pad: { symbol: logos[input.family()], says: input.pad() },
  })[input.device()];
let told = { last: inHand().says, when: {} },
  hide = 0;
const notify = () => {
  const notice = inHand(),
    [next, speak] = tell(told, notice.says, performance.now(), see("finding"));
  if (next === told) return;
  told = next;
  clearTimeout(hide);
  if (!speak) {
    show("told", false);
    return;
  }
  store.update({ "/notice": notice, "/told": true });
  hide = window.setTimeout(() => show("told", false), HOLD);
};
/** Whether something here has offered itself to his hand. Its line fades after a moment, the thing stays. */
export const reach = { on: false };
/** What a key would do stands in the middle and goes when he goes. News joins the pile on the left. */
export const note = (notice: Notice, hold = HOLD): void => {
  if (!notice.action && !notice.accept) {
    post({ title: notice.says, symbol: notice.symbol || undefined, least: hold });
    return;
  }
  clearTimeout(hide);
  if (notice.action === "arms" || notice.action === "board") reach.on = true;
  store.update({ "/notice": notice, "/told": true });
  hide = window.setTimeout(() => show("told", false), hold);
};
export const hush = (): void => {
  clearTimeout(hide);
  reach.on = false;
  if (see("told")) show("told", false);
};
/** A short notice of what a key would do here, such as the skates on the ice. */
export const offer = (action: string, says: string): void => note({ symbol: "", says, action }, HOLD * 2);
document.documentElement.dataset.device = input.device();
presses();
const by = (hand: "keys" | "hand") => {
  document.documentElement.dataset.by = hand;
};
addEventListener("keydown", () => by("keys"), true);
addEventListener("pointerdown", () => by("hand"), true);
addEventListener(
  "pointermove",
  (e) => {
    if ((e.movementX || e.movementY) && input.device() !== "pad") by("hand");
  },
  true,
);
input.heard(() => {
  const device = input.device();
  if (device !== see("device")) {
    show("device", device);
    show("tab", device === "pad" ? "pad" : "desk");
  }
  show("family", input.family());
  show("touchpad", input.touchpad());
  notify();
  if (see("sheet") === "none" || see("sheet") === "world") show("keys", input.active);
  document.documentElement.dataset.device = device;
  if (device === "pad") by("keys");
});

export const live = new Map<string, HTMLElement | SVGSVGElement>();
export const bind = (name: string) => (e: HTMLElement | SVGSVGElement | null) => {
  if (e) live.set(name, e);
  else live.delete(name);
};
export const say = (name: string, text: string) => {
  const e = live.get(name);
  if (e && e.textContent !== text) e.textContent = text;
};
export const useFrame = (job: (dt: number) => void) => {
  const now = useRef(job);
  useEffect(() => {
    now.current = job;
  });
  useEffect(() => {
    let frame = 0,
      before = performance.now();
    const loop = (time: number) => {
      now.current(Math.max(0, Math.min(0.05, (time - before) / 1000)));
      before = time;
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);
};
