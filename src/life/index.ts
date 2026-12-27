import { left } from "../saves/left.ts";
import { world } from "../core/world";
import { aged, type Life, lived, served, type Term } from "./rules.ts";

const KEY = "life";
/** His life so far. */
export const life = {
  get: (): Life => lived(localStorage.getItem(KEY), world.get().who.age),
  /** The years pass while it is dark. Whoever dies in there is seen once more as he was at the end. */
  passes: ({ years, dies }: Term): void => {
    const now = served(life.get(), years);
    if (years) world.set({ who: aged(world.get().who, now.age) });
    if (!dies && !left.now) localStorage.setItem(KEY, JSON.stringify(now));
  },
};
