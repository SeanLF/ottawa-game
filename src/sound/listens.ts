import { cheat } from "../core/cheat.ts";
import { ease } from "../chrome/ease.ts";
import { see, store } from "../chrome/view";
import { honours, feats } from "../feats";
import { onHappen } from "../core/happens.ts";
import { cries, leaves } from "./crier.ts";
import { best, type Moment, moment, tuned } from "./moments.ts";
import { onRing } from "../chrome/toasts.ts";
import { readies, recorded, stops, tells } from "./told.ts";

const SIZES: Record<string, Moment> = { common: "small", rare: "large", "very rare": "rare" },
  /** Who reads it out needs nobody to call it out as well. */ READS = 12;
/** While a menu, the map or a search is open, what happens in the city waits, as its notice does. */
const shut = (): boolean =>
  !["none", "world", "player"].includes(see("sheet")) || see("map") === "large" || see("finding") || see("telling");
let waiting: Moment[] = [],
  was = shot();
function shot() {
  return { open: shut(), leaves: see("game")?.leaves?.now ?? 0 };
}
const news = (what: Moment, by = 0): void => {
  if (shut()) waiting.push(what);
  else moment(what, by);
};
/** What happened while he read the menu is heard when he closes it. The menu, the wheel and the map have no sounds of their own: he sees what he does there. */
const looked = (): void => {
  const now = shot(),
    old = was;
  was = now;
  if (old.open && !now.open && waiting.length) {
    const one = best(waiting);
    waiting = [];
    if (one) setTimeout(() => moment(one), 250);
  }
  if (now.leaves < old.leaves && now.leaves > 0) news("leaf lost");
};
/** Starts to listen. Only what he could miss while he plays has a sound: the police, the end of a chase, and an achievement. Never two at once. */
export const listens = (): void => {
  tuned();
  cries();
  let won = new Set(Object.keys(honours.get().won));
  store.subscribe(looked);
  honours.on(() => {
    const now = Object.keys(honours.get().won);
    for (const id of now) if (!won.has(id)) readies(id);
    won = new Set(now);
  });
  /** Notes and voice come with the card, not before it. */
  onRing((id, on) => {
    if (!on) {
      stops(id);
      return;
    }
    if (recorded(id)) {
      leaves(READS);
      tells(id);
    }
    news(SIZES[feats.find((f) => f.id === id)?.rare ?? ""] ?? "small");
  });
  cheat.heard(() => moment("cheat"));
  let loud = ease.get().loud;
  /** The volume is the one setting that he can only judge by hearing it. */
  ease.on(() => {
    const now = ease.get().loud;
    if (now !== loud && shut()) moment("choose");
    loud = now;
  });
  onHappen(({ what, much }) => {
    if (what === "wanted") news("leaf", much - 1);
    if (what === "lost") news("leaf lost");
    if (what === "down") moment("taken out");
    if (what === "caught") moment("arrested");
  });
};
