import { createStateStore } from "@json-render/core";
import type { Notice, View } from "../contracts/view.ts";
import { input } from "./controls.ts";
import { type Told, tell } from "./input-device-notice.ts";
import { post } from "./toast-queue.ts";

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
const HOLD = 2500;
let told: Told | undefined, hide: ReturnType<typeof setTimeout> | undefined;
export const tellDevice = (notice: Notice): void => {
  if (!told) {
    told = { last: notice.says, when: {} };
    return;
  }
  const [next, speak] = tell(told, notice.says, performance.now(), see("finding"));
  if (next === told) return;
  told = next;
  clearTimeout(hide);
  if (!speak) {
    show("told", false);
    return;
  }
  store.update({ "/notice": notice, "/told": true });
  hide = setTimeout(() => show("told", false), HOLD);
};
export const reach = { on: false };
export const note = (notice: Notice, hold = HOLD): void => {
  if (!notice.action && !notice.accept) {
    post({ title: notice.says, symbol: notice.symbol || undefined, least: hold });
    return;
  }
  clearTimeout(hide);
  if (notice.action === "arms" || notice.action === "board") reach.on = true;
  store.update({ "/notice": notice, "/told": true });
  hide = setTimeout(() => show("told", false), hold);
};
export const hush = (): void => {
  clearTimeout(hide);
  reach.on = false;
  if (see("told")) show("told", false);
};
export const offer = (action: string, says: string): void => note({ symbol: "", says, action }, HOLD * 2);

const text = new Set<(name: string, words: string) => void>();
export const onSay = (write: (name: string, words: string) => void): void => {
  text.add(write);
};
export const say = (name: string, words: string): void => {
  for (const write of text) write(name, words);
};
