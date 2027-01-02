import type { Motion } from "../../../base/contracts/vehicle-motion.ts";
import type { Wish } from "../../../play/player/move.ts";

export interface Lane {
  hold: (x: number, y: number) => [number, number];
  floor: (x: number, y: number) => number;
}
export const chute: {
  lane: (x: number, y: number, z: number) => Lane | null;
  skates: (m: Motion, at: { x: number; y: number }, wish: Wish, z: number, dt: number) => number | null;
} = { lane: () => null, skates: () => null };
