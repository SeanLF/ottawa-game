import { cityOf } from "../../base/city-styles/city.ts";
import { CELL, lean, me } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { lacksFronts } from "../../base/design/facade-shader.ts";
import { heldSystems } from "../../base/quality/deferred-systems.ts";
import type { houses } from "../../place/buildings/houses/index.ts";
import type { Buildings } from "../../place/buildings/interiors/hall-streaming.ts";
import type { Block } from "../../place/ground/city-blocks/block.ts";
import { sourced } from "../../place/ground/city-blocks/data-coverage.ts";
import { awaited, cellsWithin, NEAR, type Part } from "./loading-curtain.ts";

export const needing = ({
  blocks,
  failed,
  doors,
  beyond,
  homes,
  paved,
  systems,
  inDoors,
  indoor,
  grown,
  shaders,
}: {
  blocks: ReadonlyMap<string, Block>;
  failed: (i: number, j: number) => boolean;
  doors: { ready: (i: number, j: number) => number; coming: (within: number) => number };
  beyond: { readonly now: { there: (x: number, y: number) => boolean } | null };
  homes: Pick<ReturnType<typeof houses>, "state">;
  paved: () => { ready: (i: number, j: number) => boolean } | null;
  systems: Iterable<readonly [string, boolean]>;
  inDoors: () => boolean;
  indoor: () => Buildings | null;
  grown: () => boolean;
  shaders: () => Part;
}): (() => Part[]) => {
  const held: ReadonlySet<string> = new Set(heldSystems(lean, me.dream));
  const underfoot = (): boolean => {
    const i = Math.floor(me.x / CELL),
      j = Math.floor(me.y / CELL);
    return sourced(i, j) && !failed(i, j) ? doors.ready(i, j) === 1 : (beyond.now?.there(me.x, me.y) ?? false);
  };
  const near = (): Part[] => {
    const cells = cellsWithin(me.x, me.y, NEAR, CELL).filter(([i, j]) => sourced(i, j) && !failed(i, j)),
      standing = cells.map(([i, j]) => blocks.get(`${i},${j}`)).filter((b) => b !== undefined),
      count = (name: string, good: (b: Block) => boolean): Part => ({
        name,
        all: cells.length,
        done: standing.filter(good).length,
      });
    return [
      { name: "blocks", all: cells.length, done: standing.length },
      count("shown", (b) => doors.ready(b.i, b.j) > 0),
      count("houses", (b) => homes.state(b.i, b.j) !== "making"),
      count("paving", (b) => paved()?.ready(b.i, b.j) ?? !cityOf(world.get().style).paving),
      count("shop fronts", (b) => !lacksFronts(b, me.x, me.y)),
    ];
  };
  const hall = (): Part[] => {
    const inside = indoor();
    return inside?.elsewhere() ? [{ name: "hall", all: 1, done: Number(inside.at()?.ready() ?? false) }] : [];
  };
  return () => [
    { name: "street underfoot", all: 1, done: Number(underfoot()), essential: true },
    ...near(),
    ...awaited(systems, held, inDoors(), Boolean(indoor()?.elsewhere())),
    ...hall(),
    { name: "plants", all: 1, done: Number(grown()) },
    ...(inDoors() ? [] : [shaders()]),
    { name: "last pieces", all: 1, done: Number(doors.coming(NEAR) === 0) },
  ];
};
