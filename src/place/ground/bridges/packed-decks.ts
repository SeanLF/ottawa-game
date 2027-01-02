import type { Deck } from "./bridge-decks.ts";
import type { Edge } from "./parapet.ts";
import { runsOf } from "./rails.ts";

const rows = (list: readonly (readonly number[])[]) => {
  const width = list[0]?.length ?? 0;
  return { width, count: list.length, data: Float64Array.from(list.flat()) };
};
const expand = <T extends number[]>({ width, count, data }: ReturnType<typeof rows>): T[] =>
  Array.from({ length: count }, (_, i) => Array.from(data.subarray(i * width, (i + 1) * width)) as T);

export const pending = (decks: readonly Deck[]) => {
  const rails = runsOf(decks);
  return decks.map(({ rings, grid, roads, aprons, v, t, edge, truss, piers, open, name, dry, closed, when }, i) => {
    const xs = rings[0].map((p) => p[0]),
      ys = rings[0].map((p) => p[1]);
    return {
      box: new Float64Array([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]),
      rings: rings.map(rows),
      grid,
      roads: roads.map(({ line, way, lanes, wide }) => ({ line: rows(line), way, lanes, wide })),
      aprons: aprons && rows(aprons),
      v: Float64Array.from(v),
      t: Uint32Array.from(t),
      edge: edge && Float64Array.from(edge),
      truss: rows(truss),
      piers,
      open,
      name,
      dry,
      closed,
      when,
      rails: rows(rails[i].runs.flat()),
    };
  });
};
export const unpack = ({
  rings,
  grid,
  roads,
  aprons,
  v,
  t,
  edge,
  truss,
  piers,
  open,
  name,
  dry,
  closed,
  when,
  rails,
}: ReturnType<typeof pending>[number]): { deck: Deck; runs: [Edge, Edge][] } => {
  const ends = expand<[number, number, number, number]>(rails);
  return {
    deck: {
      rings: rings.map((r) => expand(r)),
      grid,
      roads: roads.map(({ line, ...road }) => ({ ...road, line: expand(line) })),
      aprons: aprons && expand(aprons),
      v: Array.from(v),
      t: Array.from(t),
      edge: edge && Array.from(edge),
      truss: expand(truss),
      piers,
      open,
      name,
      dry,
      closed,
      when,
    },
    runs: Array.from({ length: ends.length / 2 }, (_, i) => [ends[i * 2], ends[i * 2 + 1]]),
  };
};
