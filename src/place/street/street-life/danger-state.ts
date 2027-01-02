import { world } from "../../../base/core/world-settings.ts";
import { gameOf } from "../../../base/core/world-state-schema.ts";
import { moodOf, seesDanger } from "./danger-notice.ts";

interface Spot {
  x: number;
  y: number;
}
let danger: readonly Spot[] = [],
  ended = false;
export const mood = () => moodOf(ended ? "calm" : gameOf(world.get().game).mood);
export const clearDanger = (): void => {
  danger = [];
  ended = false;
};
export const endDanger = (): void => {
  danger = [];
  ended = true;
};
world.on((now, old) => {
  if (now.game !== old.game) clearDanger();
});
export const warnOf = (all: readonly Spot[]): void => {
  danger = all;
};
export const nearDanger = (p: Spot, sees: (at: Spot) => boolean): boolean => seesDanger(p, danger, mood().notice, sees);
