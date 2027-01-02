import type { Order } from "../../../life/people/person.ts";

const HANDS = 2.4,
  CATCH = 5;
export const inHand = ({ act, pace = 0, since }: Order): boolean =>
  act === "jog" && since === undefined && pace > 0 && pace <= HANDS;
export const trail = (v: number, pace: number): number => -Math.max(0, v - pace) / CATCH;
