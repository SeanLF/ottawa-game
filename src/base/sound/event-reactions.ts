import { feats, honours } from "../../play/achievements/index.ts";
import { ease } from "../core/accessibility-settings.ts";
import { cheat } from "../core/cheat-code.ts";
import { onHappen } from "../core/game-events.ts";
import { onRing } from "../core/toast-queue.ts";
import { see, store } from "../core/ui-store.ts";
import { cries, leaves } from "./announcer-calls.ts";
import { best, type Moment, moment, tuned } from "./cue-priority.ts";
import { readies, recorded, stops, tells } from "./spoken-lines.ts";

const SIZES: Record<string, Moment> = { common: "small", rare: "large", "very rare": "rare" },
  READS = 12;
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
