import { see, show } from "../chrome/view";
import { post } from "../chrome/toasts.ts";
import { input } from "../core/controls";
import { past } from "../core/past";
import { sounds } from "../games/sounds.ts";
import { clears } from "../drink/clears.ts";
import { happen } from "../core/happens.ts";
import { purse } from "../purse";
import { skips } from "../day/wait";
import { later } from "../day/shut.ts";
import type { Own } from "../taking/garage.ts";
import { shelf } from "../taking/shelf.ts";
import { recorded } from "../sound/recorded.ts";
import { type Line } from "../purse/rules.ts";
import { world } from "../core/world";
import { undress } from "../you/who";
import { kit } from "./kit.ts";
import { ate, bill, type Dish, heals, type Menu, pays, table } from "./menus.ts";
import { bars, buys, looked, receipt, sells, type Trade, type Ware } from "./rules.ts";

/** What the bar pours, for how much, and the glass itself: false when he cannot pay. */
export interface Pour {
  says: string;
  price: number;
  take: () => boolean;
}
export interface Shop {
  name: string;
  trade: Trade | null /** The word at its door, if not the usual one. */;
  says?: string /** Of a shop on the pavement. */;
  door?: {
    at: readonly [number, number];
    out: readonly [number, number];
  } /** Where one eats: this instead of the wares. */;
  menu?: Menu | null;
  pours?: () => Pour /** Begins a ride for some minutes, once it is paid. */;
  rents?: (what: NonNullable<Ware["gives"]["rents"]>) => void;
}
/** Without a door he bought it in the Rideau Centre, and it comes to the one through which he leaves. */
export interface Due {
  car: Own;
  door?: Shop["door"];
}
const ears = new Set<() => void>();
let shop: Shop | null = null,
  done: Line[] = [],
  had: Dish[] = [];
const till = recorded(sounds());
const deal = (line: Line, floor?: number): boolean => {
  if (!purse.trade(line, floor)) return false;
  till.say("till");
  return true;
};
const trades = (line: Line): boolean => {
  if (!deal(line)) return false;
  done = [...done, line];
  return true;
};
/** The shop he stands in, with its panel. Any place with a trade or a kitchen can open it. */
export const counter = {
  get: () => shop,
  /** Cars he has paid for and that are not at the door yet. */ due: [] as readonly Due[],
  on: (f: () => void) => {
    ears.add(f);
    return () => {
      ears.delete(f);
    };
  },
  open: (at: Shop): void => {
    shop = at;
    done = [];
    had = [];
    till.wants("till");
    ears.forEach((f) => {
      f();
    });
    show("sheet", "shop");
    input.layer("sheet", true);
  },
  buy: (w: Ware): void => {
    const { money, goods } = purse.get();
    const { heals: health, looks, trains, passes, ride } = w.gives,
      { who } = world.get();
    if (bars(w, money, goods, false, who) || !trades(buys(w))) return;
    if (health) happen("ate", w.id, health);
    if (looks) world.set({ who: looked(who, looks) });
    if (trains) happen("trained", trains.skill, trains.points);
    if (passes) {
      skips(later(world.get().hour, passes));
      if ("until" in passes) happen("ate", w.id, 100);
      counter.shut();
      if (w.line) post({ title: w.says, line: w.line, symbol: w.symbol });
    }
    if (ride) {
      shelf.gains(ride);
      counter.due = [...counter.due, { car: ride, door: shop?.door }];
    }
    if (w.gives.wears) {
      kit.dress(w);
      undress();
    }
    if (w.gives.sobers || w.gives.hearts) clears();
    if (w.gives.rents) {
      counter.shut();
      shop?.rents?.(w.gives.rents);
    }
  },
  sell: (w: Ware): void => {
    if (trades(sells(w)) && w.gives.ride) {
      const { ride } = w.gives;
      shelf.loses(ride);
      counter.due = counter.due.filter((d) => d.car !== ride);
    }
  },
  /** He eats or drinks it at once. False when neither he nor the tab can pay for it. */
  order: (d: Dish): boolean => {
    if (d.price === null) return shop?.pours?.().take() ?? false;
    const way = pays(d.price, purse.get().money);
    if (!way || (d.price && !deal(ate(d), way === "tab" ? table.tab : 0))) return false;
    had = [...had, d];
    clears();
    happen("ate", d.id, heals(d, world.get().month));
    return true;
  },
  shut: (): void => {
    if (see("sheet") !== "shop") return;
    show("sheet", "none");
    input.layer("sheet", false);
  },
  /** He has left the counter: one note for all of it. */
  left: (): void => {
    const has = purse.get().money,
      notes = [receipt(done, has, past()), bill(had, has, past())];
    done = [];
    had = [];
    for (const note of notes) if (note) post({ ...note, ...purse.news });
  },
};
