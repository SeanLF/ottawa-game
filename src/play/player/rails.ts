import { railEdges } from "../../base/core/stair-rails.ts";
import { abutments } from "../../place/ground/bridges/abutment.ts";
import type { Deck } from "../../place/ground/bridges/bridge-decks.ts";
import { RAILS, type Railed, runsOf, slopeOf } from "../../place/ground/bridges/rails.ts";

type Part = Railed & Pick<Deck, "rings" | "truss" | "roads" | "open">;
const UNDER = 1.15,
  SEEN = 1.6,
  THIN = 0.24;
export const endsOf = (decks: readonly Pick<Deck, "rings">[]): number[] =>
  decks
    .flatMap(({ rings }) => rings.flatMap(abutments))
    .flatMap(({ front, piers }) => (front ? [front, ...piers] : piers))
    .flatMap(([a, b]) => {
      const low = Math.min(a[3], b[3]),
        high = Math.min(a[2], b[2]) - UNDER - low;
      return high > SEEN ? [a[0], a[1], b[0], b[1], 0.01, high, low, -1] : [];
    });
const postsOf = (decks: readonly Part[]): number[] =>
  decks.flatMap(({ truss }) =>
    truss.flatMap(([ax, ay, bx, by, low, high]) =>
      high - low > 3.5
        ? [
            [ax, ay],
            [bx, by],
          ].flatMap(([x, y]) => [
            ...[x - THIN, y, x + THIN, y, 0.01, high - low, low, -1],
            ...[x, y - THIN, x, y + THIN, 0.01, high - low, low, -1],
          ])
        : [],
    ),
  );
export const railsOf = (decks: readonly Part[]): Float32Array =>
  new Float32Array([
    ...runsOf(decks).flatMap(({ kind, runs }) => runs.flatMap((run) => railEdges(slopeOf(run), RAILS[kind].top))),
    ...postsOf(decks),
  ]);

export const barriersOf = (decks: readonly Deck[]) => Float32Array.from([...railsOf(decks), ...endsOf(decks)]);
