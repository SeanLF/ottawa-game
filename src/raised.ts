import { type Deck, lay } from "./decks";
import { railsOf } from "./player/rails";

/** A floor that a model brings along, such as a lookout or a footbridge. low: it lies on the ground, so nothing under it is dry. */
export interface Raised { rings: Deck["rings"]; grid: Deck["grid"]; low?: boolean }
const edges: number[] = [];
export const raise = (floors: readonly Raised[], walls: readonly number[]): void => {
  for (const { rings, grid, low } of floors) lay({ name: "", dry: 1, rings, grid, v: [], t: [], roads: [], truss: [], ...(low && { when: () => true }) });
  for (const e of railsOf(floors.map(({ rings }) => ({ rings, truss: [], roads: [] })))) edges.push(e);
  edges.push(...walls);
};
/** Rails and walls of these models at their own height: over or under them the way is free. */
export const raised = (): readonly number[] => edges;
