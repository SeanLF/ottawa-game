import type { Wear } from "../people/clothes.ts";
import { WORN } from "../people/clothes.ts";
import coats from "./coats.json" with { type: "json" };

export { coats };
export type Coat = keyof typeof coats;
const ink = (tone: string): number => Number.parseInt(tone.slice(1), 16);
/** The colours of a coat of the house, as the people of the city wear theirs. */
export const wearOf = (coat: Coat): Wear => {
  const { coat: tone, accent, leather, pieces } = coats[coat];
  return [ink(tone), ink(accent), ink(leather), pieces.reduce((n, p) => n + WORN[p as keyof typeof WORN], 0)];
};
/** The name of whoever wears it, among the people. */
export const calledIn = (coat: Coat): string => `${coats[coat].body}-${coat}`;
