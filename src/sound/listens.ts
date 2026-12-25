import { cheat } from "../cheat.ts";
import { ease } from "../chrome/ease.ts";
import { said } from "../chrome/said.ts";
import { see, store } from "../chrome/view";
import { honours, feats } from "../feats";
import { onHappen } from "../happens.ts";
import { skills } from "../skills";
import { barred, slotsOf } from "../wheel";
import { world } from "../world";
import { best, type Moment, moment, tuned } from "./moments.ts";

const SIZES: Record<string, Moment> = { common: "small", rare: "large", "very rare": "rare" }, PAYS = 2300, MENU = ".menu", KEYS = "keys";
/** While a menu, the map or a search is open, what happens in the city waits, as its notice does. */
const shut = (): boolean => !["none", "world"].includes(see("sheet")) || see("map") === "large" || see("finding") || see("telling");
const sums = () => skills.all.reduce((n, s) => n + skills.level(s.id).at, 0);
let waiting: Moment[] = [], was = shot();
function shot() { return { open: shut(), sheet: see("sheet"), row: see("row"), wheel: see("wheel"), leaves: see("game")?.leaves?.now ?? 0 }; }
const news = (what: Moment, by = 0): void => { if (shut()) waiting.push(what); else moment(what, by); };
/** What the page shows tells what he did: nothing in the menu, the wheel or the map has to say it. */
const looked = (): void => {
  const now = shot(), old = was;
  was = now;
  if (now.open !== old.open) { moment(now.open ? "open" : "close"); if (!now.open && waiting.length) { const one = best(waiting); waiting = []; if (one) setTimeout(() => moment(one), 250); } }
  else if (now.sheet !== old.sheet) moment(now.sheet === "none" ? "close" : old.sheet === "none" ? "open" : "choose");
  else if (now.row !== old.row && old.row && now.row) moment("move");
  if (now.wheel !== old.wheel) {
    const slot = !now.wheel && old.wheel && old.wheel.at !== null ? slotsOf(old.wheel.page)[old.wheel.at] : null;
    if (!old.wheel) moment("open"); else if (now.wheel) { if (now.wheel.at !== null || now.wheel.page !== old.wheel.page) moment("move"); } else moment(!slot ? "close" : barred(slot) ? "refuse" : "choose");
  }
  if (now.leaves < old.leaves && now.leaves > 0) news("leaf lost");
};
const inside = (e: Event): HTMLElement | null => (e.target instanceof HTMLElement && e.target.closest(MENU) ? e.target : null);
/** Starts to listen. Everything the game tells him has its sound here, so that they are of one family and never two at once. */
export const listens = (): void => {
  tuned();
  let level = sums(), won = new Set(Object.keys(honours.get().won));
  store.subscribe(looked);
  said.on(() => news("notice"));
  skills.on(() => { const now = sums(); if (now > level) news("level"); level = now; });
  honours.on(() => { const now = Object.keys(honours.get().won); for (const id of now) if (!won.has(id)) news(SIZES[feats.find((f) => f.id === id)?.rare ?? ""] ?? "small"); won = new Set(now); });
  cheat.heard(() => moment("cheat"));
  ease.on(() => { if (shut()) moment("move"); });
  world.on((now, old) => { if (see("sheet") !== "none" && !(now.now && old.now)) moment("move"); });
  onHappen(({ what, much }) => {
    if (what === "wanted") news("leaf", much - 1);
    if (what === "lost") news("leaf lost");
    if (what === "down") moment("taken out");
    if (what === "caught") moment("arrested");
    if (what === "fined") setTimeout(() => moment("money"), PAYS);
  });
  document.addEventListener("focusin", (e) => { if (inside(e) && document.documentElement.dataset.by === KEYS) moment("move"); });
  document.addEventListener("click", (e) => { const on = inside(e)?.closest<HTMLElement>("button, a, [role=switch], [role=tab]"); if (on) moment(on.getAttribute("aria-disabled") === "true" ? "refuse" : "choose"); }, true);
};
