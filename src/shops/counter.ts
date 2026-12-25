import { see, show } from "../chrome/view";
import { post } from "../chrome/toasts.ts";
import { input } from "../controls";
import { past } from "../past";
import { sounds } from "../games/sounds.ts";
import { clears } from "../drink/clears.ts";
import { purse } from "../purse";
import { recorded } from "../sound/recorded.ts";
import { type Line } from "../purse/rules.ts";
import { kit } from "./kit.ts";
import { bars, buys, receipt, sells, type Trade, type Ware } from "./rules.ts";

export interface Shop { name: string; trade: Trade; /** Begins a ride for some minutes, once it is paid. */ rents?: (what: NonNullable<Ware["gives"]["rents"]>) => void }
const ears = new Set<() => void>();
let shop: Shop | null = null, done: Line[] = [];
const till = recorded(sounds());
const deal = (line: Line): boolean => { if (!purse.trade(line)) return false; till.say("till"); done = [...done, line]; return true; };
/** The shop he stands in, with its panel. Any place with a trade can open it. */
export const counter = {
  get: () => shop,
  on: (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; },
  open: (at: Shop): void => { shop = at; done = []; till.wants("till"); ears.forEach((f) => { f(); }); show("sheet", "shop"); input.layer("sheet", true); },
  buy: (w: Ware): void => {
    const { money, goods } = purse.get();
    if (bars(w, money, goods) || !deal(buys(w))) return;
    if (w.gives.wears) kit.dress(w);
    if (w.gives.sobers || w.gives.hearts) clears();
    if (w.gives.rents) { counter.shut(); shop?.rents?.(w.gives.rents); }
  },
  sell: (w: Ware): void => { deal(sells(w)); },
  shut: (): void => { if (see("sheet") !== "shop") return; show("sheet", "none"); input.layer("sheet", false); },
  /** He has left the counter: one note for all of it. */
  left: (): void => { const note = receipt(done, purse.get().money, past()); done = []; if (note) post({ ...note, ...purse.news }); },
};
