import { world } from "../../base/core/world-settings.ts";
import { honours } from "../achievements/index.ts";
import { given } from "./appearance-recipe.ts";

export const gifts = (): void => {
  let had = honours.get().won;
  honours.on(() => {
    const { won } = honours.get(),
      who = given(world.get().who, had, won);
    had = won;
    if (who) world.set({ who });
  });
};
