import { purse } from "../purse";
import { armourOf, type Goods, nextOf, type Suit, suitOf, used, type Uses, type Ware } from "./rules.ts";

const KEY = "worn",
  ears = new Set<() => void>();
let giver: (w: Ware) => void = () => {};
let worn = localStorage.getItem(KEY),
  asked: { worn: string | null; goods: Goods; suit: Suit | null } | null = null,
  lent: Suit | null = null;
/** Uses up one thing that does this, and says which; null when he has none. */
const uses = (what: Uses): Ware | null => {
  const one = nextOf(what, purse.get().goods);
  return one && purse.trade(used(one)) ? one : null;
};
/** What he bought helps by itself, so no key is needed for it. */
export const kit = {
  /** At the beginning of a round. */
  meal: () => uses("hearts"),
  /** With one heart left. */
  mends: () => uses("mends"),
  /** With an empty gun. */
  rounds: () => uses("rounds"),
  /** The share of a hit that still hurts. */
  armour: (): number => armourOf(purse.get().goods),
  /** The clothes from a shop that he has on, always the same object while nothing changes; null for his own. */
  suit: (): Suit | null => {
    if (lent) return lent;
    const { goods } = purse.get();
    if (asked?.worn !== worn || asked.goods !== goods) asked = { worn, goods, suit: suitOf(worn, goods) };
    return asked.suit;
  },
  /** Somebody else's coat that he has on for a while. */
  lent: (): Suit | null => lent,
  wears: (w: Ware): boolean => worn === w.id && (lent !== null || kit.suit() !== null),
  /** Puts it on, or with null his own clothes. */
  dress: (w: Ware | null): void => {
    worn = w?.id ?? null;
    if (worn) localStorage.setItem(KEY, worn);
    else localStorage.removeItem(KEY);
    ears.forEach((f) => {
      f();
    });
  },
  /** Somebody else's coat, for a while; null gives it back. */
  lends: (s: Suit | null): void => {
    lent = s;
    ears.forEach((f) => {
      f();
    });
  },
  /** To whoever stands near him in the street. */
  gives: (w: Ware): void => giver(w),
  /** Who knows the street says how that is done. */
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
