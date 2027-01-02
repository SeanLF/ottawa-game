import { HELD } from "./habits.ts";
import { isBedded } from "./unhoused.ts";

export interface Carried {
  shown: string;
  carry: string;
  told?: { act: string };
}
export const carried = ({ shown, carry, told }: Carried): string => {
  if (told?.act === "films" || (!told && shown === "films")) return "phone";
  if (shown.startsWith("asks")) return "mic";
  if (shown.startsWith("umbrella")) return HELD.includes(carry) ? carry : "umbrella";
  if (shown === "bag" || shown === "pram") return shown;
  if (isBedded(shown)) return "bedroll";
  if (shown === "smokes") return "cigarette";
  if (shown.startsWith("carts")) return "cart";
  if (shown.startsWith("rolls")) return "walker";
  if (shown.startsWith("cane")) return "cane";
  return "";
};
