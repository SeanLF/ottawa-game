import type { Motion, Wish } from "../player/move.ts";

/** A place that holds him: he stays within its boards and stands on its floor. */
export interface Lane {
  hold: (x: number, y: number) => [number, number];
  floor: (x: number, y: number) => number;
}
/** What the ice track does with him while it stands. Without it nothing here answers. */
export const chute: {
  /** The track around him, for feet at this height. */
  lane: (x: number, y: number, z: number) => Lane | null;
  /** On skates the track carries him itself: it sets his motion and says how high he is over the ice, or null when he skates by himself. */
  skates: (m: Motion, at: { x: number; y: number }, wish: Wish, z: number, dt: number) => number | null;
} = { lane: () => null, skates: () => null };
