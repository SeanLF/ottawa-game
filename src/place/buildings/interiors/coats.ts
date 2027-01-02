import type { Wear } from "../../../life/people/clothes.ts";
import { WORN } from "../../../life/people/clothes.ts";
import coats from "./coats.json" with { type: "json" };

export { coats };
export type Coat = keyof typeof coats;
const ink = (tone: string): number => Number.parseInt(tone.slice(1), 16);
export const wearOf = (coat: Coat): Wear => {
  const { coat: tone, accent, leather, pieces } = coats[coat];
  return [ink(tone), ink(accent), ink(leather), pieces.reduce((n, p) => n + WORN[p as keyof typeof WORN], 0)];
};
export const calledIn = (coat: Coat): string => `${coats[coat].body}-${coat}`;
