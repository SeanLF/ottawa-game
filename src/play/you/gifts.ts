import { honours } from "../feats";
import { world } from "../../base/core/world";
import { given } from "./recipe.ts";

export const gifts = (): void => {
  let had = honours.get().won;
  honours.on(() => {
    const { won } = honours.get(),
      who = given(world.get().who, had, won);
    had = won;
    if (who) world.set({ who });
  });
};
