import { honours } from "../feats";
import { world } from "../world";
import { COSTUMES, costumeOf, earns } from "./costumes.ts";

/** Something warm that he has just earned goes on at once. What a day dresses him in anyway, and what would replace his own clothes, he only finds among his outfits. */
export const gifts = (): void => {
  let had = honours.get().won;
  honours.on(() => {
    const { won } = honours.get(), { who } = world.get(), got = COSTUMES.find((id) => { const by = earns(id); return by !== null && by.feat in won && !(by.feat in had) && costumeOf(id, who.body).model !== null; });
    had = won;
    if (got) world.set({ who: { ...who, costume: got } });
  });
};
