import { type Deck, lay } from "./decks";
import { railsOf } from "../player/rails";

/** A floor that a model brings along, such as a lookout or a footbridge. low: it lies on the ground, so nothing under it is dry. */
export interface Raised {
  rings: Deck["rings"];
  grid: Deck["grid"];
  low?: boolean /** Its earth and planks: corners of [x, y, z, metres from the edge], and triangles. */;
  v?: number[];
  t?: number[];
}
const all: { edges: number[]; stands: () => boolean }[] = [];
export const raise = (
  floors: readonly Raised[],
  walls: readonly number[],
  {
    later = false,
    alone = false,
    stands = () => true,
  }: {
    /** It is not there in the 1890s. */ later?: boolean /** It stands in only some versions of the city, so it is no floor in the others. */;
    alone?: boolean;
    stands?: () => boolean;
  } = {},
): void => {
  if (!floors.length && !walls.length) return;
  for (const { rings, grid, low } of floors)
    lay(
      {
        name: "",
        dry: 1,
        rings,
        grid,
        v: [],
        t: [],
        roads: [],
        truss: [],
        ...((low || alone) && { when: alone ? stands : () => true }),
      },
      later,
    );
  all.push({ edges: [...railsOf(floors.map(({ rings }) => ({ rings, truss: [], roads: [] }))), ...walls], stands });
};
/** Rails and walls of these models at their own height: over or under them the way is free. */
export const raised = (): readonly number[] => all.flatMap(({ edges, stands }) => (stands() ? edges : []));
