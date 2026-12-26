import { cheat } from "../cheat.ts";
import { ease } from "../chrome/ease.ts";
import { said } from "../chrome/said.ts";
import { see, store } from "../chrome/view";
import { honours, feats } from "../feats";
import { onHappen } from "../happens.ts";
import { skills } from "../skills";
import { barred, slotsOf } from "../wheel";
import { cries, leaves } from "./crier.ts";
import { best, type Moment, moment, tuned } from "./moments.ts";
import { recorded, tells } from "./told.ts";

const SIZES: Record<string, Moment> = { common: "small", rare: "large", "very rare": "rare" }, PAYS = 2300, /** Who reads it out needs nobody to call it out as well. */ READS = 12, FIVES = 5, MENU = ".menu";
/** While a menu, the map or a search is open, what happens in the city waits, as its notice does. */
const shut = (): boolean => !["none", "world", "player"].includes(see("sheet")) || see("map") === "large" || see("finding") || see("telling");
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
  if (now.wheel !== old.wheel) {
    const slot = !now.wheel && old.wheel && old.wheel.at !== null ? slotsOf(old.wheel.page)[old.wheel.at] : null;
    if (!old.wheel) moment("open"); else if (!now.wheel) moment(!slot ? "close" : barred(slot) ? "refuse" : "choose");
  }
  if (now.leaves < old.leaves && now.leaves > 0) news("leaf lost");
};
const inside = (e: Event): HTMLElement | null => (e.target instanceof HTMLElement && e.target.closest(MENU) ? e.target : null);
/** Starts to listen. Everything the game tells him has its sound here, so that they are of one family and never two at once. */
export const listens = (): void => {
  tuned();
  cries();
  let level = sums(), won = new Set(Object.keys(honours.get().won));
  store.subscribe(looked);
  said.on(() => news("notice"));
  skills.on(() => { const now = sums(); if (now > level) news(Math.floor(now / FIVES) > Math.floor(level / FIVES) ? "fifth" : "level"); level = now; });
  honours.on(() => { const now = Object.keys(honours.get().won); for (const id of now) if (!won.has(id)) { if (recorded(id)) { leaves(READS); tells(id); } news(SIZES[feats.find((f) => f.id === id)?.rare ?? ""] ?? "small"); } won = new Set(now); });
  cheat.heard(() => moment("cheat"));
  let loud = ease.get().loud;
  /** The volume is the one setting that he can only judge by hearing it. */
  ease.on(() => { const now = ease.get().loud; if (now !== loud && shut()) moment("choose"); loud = now; });
  onHappen(({ what, much }) => {
    if (what === "wanted") news("leaf", much - 1);
    if (what === "lost") news("leaf lost");
    if (what === "down") moment("taken out");
    if (what === "caught") moment("arrested");
    if (what === "fined") setTimeout(() => moment("money"), PAYS);
  });
  document.addEventListener("click", (e) => { const on = inside(e)?.closest<HTMLElement>("button, a, [role=switch], [role=tab]"); if (on) moment(on.getAttribute("aria-disabled") === "true" ? "refuse" : "choose"); }, true);
};
