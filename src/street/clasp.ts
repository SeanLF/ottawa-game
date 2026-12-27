import type { Order } from "../people/folk";

/** Up to this pace a parent keeps the child by the hand, in m/s. Faster than that both run side by side. */
const HANDS = 2.4,
  /** `keepUp` closes this share of the way in a second. */ CATCH = 5;
/** Whether a parent with this order pulls the child along by the hand. */
export const inHand = ({ act, pace = 0, since }: Order): boolean =>
  act === "jog" && since === undefined && pace > 0 && pace <= HANDS;
/** `back` of a child by the hand of somebody who goes `v` and not his usual `pace`: without it the child falls behind and the hands come apart. */
export const trail = (v: number, pace: number): number => -Math.max(0, v - pace) / CATCH;
