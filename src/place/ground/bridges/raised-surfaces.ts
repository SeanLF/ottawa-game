import { railsOf } from "../../../play/player/rails.ts";
import { type Deck, lay } from "./bridge-decks.ts";
import type { RailKind } from "./rails.ts";

export interface Raised {
  rings: Deck["rings"];
  grid: Deck["grid"];
  low?: boolean;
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
    rail,
  }: {
    later?: boolean;
    alone?: boolean;
    stands?: () => boolean;
    rail?: RailKind;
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
  all.push({
    edges: [...railsOf(floors.map(({ rings }) => ({ rings, truss: [], roads: [], rail }))), ...walls],
    stands,
  });
};
export const raised = (): readonly (readonly number[])[] =>
  all.flatMap(({ edges, stands }) => (stands() ? [edges] : []));
