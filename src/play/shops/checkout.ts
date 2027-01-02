import { input } from "../../base/core/controls.ts";
import { happen } from "../../base/core/game-events.ts";
import { past } from "../../base/core/old-city-check.ts";
import { post } from "../../base/core/toast-queue.ts";
import { see, show } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { recorded } from "../../base/sound/sample-events.ts";
import { sounds } from "../../base/sound/synth.ts";
import { later } from "../../place/street/daily-schedule/closing-times.ts";
import { skips } from "../../place/street/daily-schedule/door-waiting.ts";
import { undress } from "../character/current-character.ts";
import { clears } from "../drinking/sobering-food.ts";
import { purse } from "../money/index.ts";
import type { Line } from "../money/rules.ts";
import type { Own } from "../police/garage.ts";
import { shelf } from "../police/garage-storage.ts";
import { ate, bill, type Dish, heals, type Menu, pays, table } from "./menus.ts";
import { kit } from "./owned-items.ts";
import { bars, buys, looked, receipt, sells, type Trade, type Ware } from "./rules.ts";

export interface Pour {
  says: string;
  price: number;
  take: () => boolean;
}
export interface Shop {
  name: string;
  trade: Trade | null;
  says?: string;
  door?: {
    at: readonly [number, number];
    out: readonly [number, number];
  };
  menu?: Menu | null;
  pours?: () => Pour;
  rents?: (what: NonNullable<Ware["gives"]["rents"]>) => void;
}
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
export const counter = {
  get: () => shop,
  due: [] as readonly Due[],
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
  left: (): void => {
    const has = purse.get().money,
      notes = [receipt(done, has, past()), bill(had, has, past())];
    done = [];
    had = [];
    for (const note of notes) if (note) post({ ...note, ...purse.news });
  },
};
