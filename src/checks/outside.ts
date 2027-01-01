import type { Deck } from "../bridge/decks.ts";
import { RAILS, railsAlong, slopeOf } from "../bridge/rails.ts";
import type { Solid } from "../inside/solids.ts";
import { endsOf, railsOf, runsOf } from "../player/rails.ts";
import { abutments } from "../bridge/abutment.ts";
import type { Edge } from "../bridge/parapet.ts";
import { nearestPoint } from "../core/solid.ts";
import { railEdges } from "../core/rail.ts";
import { differences, type Difference, type Triangle } from "./solids.ts";

const ROW = 8,
  EVERY = 2;
const solidsIn = (kind: string, edges: ArrayLike<number>): Solid[] =>
  Array.from({ length: edges.length / ROW }, (_, k) => {
    const [ax, ay, bx, by, from, high, base] = Array.from({ length: ROW }, (__, n) => edges[k * ROW + n]),
      lifted = from > 0.05 ? from : 0;
    return { kind, line: [ax, ay, bx, by], foot: base + lifted, tall: high - lifted };
  });
export const compared = (place: string, solids: readonly Solid[], drawn: Triangle[]): Difference[] =>
  differences({
    hall: place,
    solids: [...solids],
    rounds: [],
    made: [{ what: place, drawn }],
    floors: [],
    stands: () => true,
    reached: new Set(),
  });
type Run = [Edge, Edge];
type Built = Pick<Deck, "rings" | "roads" | "open" | "truss" | "name">;
const STEEP = 0.05,
  BLOCK = 1.5,
  steepness = ([a, b]: Run): number => Math.abs(b[2] - a[2]) / Math.hypot(b[0] - a[0], b[1] - a[1]);
const placed = ({ rings }: Built, kind: string, run: Run): string => {
  const blocks = rings.flatMap((r) => abutments(r)).flatMap(({ piers }) => piers),
    [x, y] = [0, 1].map((c) => (run[0][c] + run[1][c]) / 2),
    reach = BLOCK + Math.hypot(run[1][0] - run[0][0], run[1][1] - run[0][1]) / 2,
    near = blocks.some(([[ax, ay], [bx, by]]) => {
      const [p, q] = nearestPoint([ax, ay], [bx, by], x, y);
      return Math.hypot(p - x, q - y) < reach;
    });
  return near ? "rail at an abutment" : steepness(run) > STEEP ? "steep rail" : `${kind} rail`;
};
export const bridgeSolids = (d: Built): Solid[] => [
  ...runsOf([d]).flatMap(({ kind, runs }) =>
    runs.flatMap((run) => solidsIn(placed(d, kind, run), railEdges(slopeOf(run), RAILS[kind].top))),
  ),
  ...solidsIn("truss", railsOf([{ ...d, rings: [] }])),
  ...solidsIn("abutment", endsOf([d])),
];
export interface Footing {
  at: readonly [x: number, y: number, z: number];
  out: readonly [x: number, y: number];
  steep: number;
  half: number;
}
export const alongRails = (d: Built, holds: (x: number, y: number) => boolean): Footing[] =>
  railsAlong(d).flatMap(([a, b]) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      many = Math.max(1, Math.round(long / EVERY)),
      n: [number, number] = [(b[1] - a[1]) / long, (a[0] - b[0]) / long];
    return Array.from({ length: many }, (_, k): Footing => {
      const u = (k + 0.5) / many,
        [x, y, z] = [0, 1, 2].map((c) => a[c] + (b[c] - a[c]) * u),
        side = holds(x + n[0] * 0.3, y + n[1] * 0.3) ? -1 : 1;
      return {
        at: [x, y, z],
        out: [n[0] * side, n[1] * side],
        steep: steepness([a, b]),
        half: long / many / 2,
      };
    });
  });
