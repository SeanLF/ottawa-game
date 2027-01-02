import { purse } from "../purse/index.ts";
import { armourOf, type Goods, nextOf, type Suit, suitOf, type Uses, used, type Ware } from "./rules.ts";

const KEY = "worn",
  ears = new Set<() => void>();
let giver: (w: Ware) => void = () => {};
let worn = localStorage.getItem(KEY),
  asked: { worn: string | null; goods: Goods; suit: Suit | null } | null = null,
  lent: Suit | null = null;
const uses = (what: Uses): Ware | null => {
  const one = nextOf(what, purse.get().goods);
  return one && purse.trade(used(one)) ? one : null;
};
export const kit = {
  meal: () => uses("hearts"),
  mends: () => uses("mends"),
  rounds: () => uses("rounds"),
  armour: (): number => armourOf(purse.get().goods),
  suit: (): Suit | null => {
    if (lent) return lent;
    const { goods } = purse.get();
    if (asked?.worn !== worn || asked.goods !== goods) asked = { worn, goods, suit: suitOf(worn, goods) };
    return asked.suit;
  },
  lent: (): Suit | null => lent,
  wears: (w: Ware): boolean => worn === w.id && (lent !== null || kit.suit() !== null),
  dress: (w: Ware | null): void => {
    worn = w?.id ?? null;
    if (worn) localStorage.setItem(KEY, worn);
    else localStorage.removeItem(KEY);
    ears.forEach((f) => {
      f();
    });
  },
  lends: (s: Suit | null): void => {
    lent = s;
    ears.forEach((f) => {
      f();
    });
  },
  gives: (w: Ware): void => giver(w),
  given: (f: (w: Ware) => void): void => {
    giver = f;
  },
  worn: () => worn,
  on: (f: () => void) => {
    ears.add(f);
    return () => {
      ears.delete(f);
    };
  },
};
