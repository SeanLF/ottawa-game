import { type Deck, lay } from "./decks";
import { railsOf } from "./player/rails";

/** A floor that a model brings along, such as a lookout or a footbridge. low: it lies on the ground, so nothing under it is dry. */
export interface Raised { rings: Deck["rings"]; grid: Deck["grid"]; low?: boolean }
const all: { edges: number[]; stands: () => boolean }[] = [];
export const raise = (floors: readonly Raised[], walls: readonly number[], { later = false, stands = () => true }: { /** It is not there in the 1890s. */ later?: boolean; stands?: () => boolean } = {}): void => {
  if (!floors.length && !walls.length) return;
  for (const { rings, grid, low } of floors) lay({ name: "", dry: 1, rings, grid, v: [], t: [], roads: [], truss: [], ...(low && { when: () => true }) }, later);
  all.push({ edges: [...railsOf(floors.map(({ rings }) => ({ rings, truss: [], roads: [] }))), ...walls], stands });
};
/** Rails and walls of these models at their own height: over or under them the way is free. */
export const raised = (): readonly number[] => all.flatMap(({ edges, stands }) => (stands() ? edges : []));
