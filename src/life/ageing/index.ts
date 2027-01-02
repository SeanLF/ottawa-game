import { world } from "../../base/core/world-settings.ts";
import { left } from "../../play/saves/game-left.ts";
import { aged, type Life, lived, served, type Term } from "./rules.ts";

const KEY = "life";
export const life = {
  get: (): Life => lived(localStorage.getItem(KEY), world.get().who.age),
  passes: ({ years, dies }: Term): void => {
    const now = served(life.get(), years);
    if (years) world.set({ who: aged(world.get().who, now.age) });
    if (!dies && !left.now) localStorage.setItem(KEY, JSON.stringify(now));
  },
};
