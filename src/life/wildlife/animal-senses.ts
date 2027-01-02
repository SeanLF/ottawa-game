import { CELL } from "../../base/core/runtime-globals.ts";
import type { Marked } from "../../base/core/versioned-map.ts";
import type { Folk } from "../people/person.ts";
import type { Walkers } from "../people/port.ts";
import type { City } from "./index.ts";
import { isBin, openCountry, ridingAs } from "./rules.ts";

interface Him {
  pose: () => { ride: string | null; laced: boolean; trips: boolean; flung: unknown };
  rams: (force: number, time: number, side: number) => void;
}

export const surroundings = ({
  floor,
  land,
  deck,
  soil,
  beyond,
  stuff,
  walker,
  walkers,
  child,
  blocks,
  push,
  spills,
}: {
  floor: Pick<City, "height">;
  land: Pick<City, "wet" | "solid" | "posts" | "above"> & {
    at: (x: number, y: number) => unknown;
    coming: (x: number, y: number) => unknown;
  };
  deck: City["deck"];
  soil: () => { under: City["under"] };
  beyond: { readonly now: { country: (x: number, y: number) => boolean } | null };
  stuff: {
    readonly now: { near: (...to: [number, number, number]) => { x: number; y: number; name: string }[] } | null;
  };
  walker: () => Him;
  walkers: Pick<Walkers, "people">;
  child: (p: Parameters<Folk["child"]>[0]) => boolean | undefined;
  blocks: Marked<string, { grove: ReturnType<NonNullable<City["grove"]>> }>;
  push: (dx: number, dy: number) => void;
  spills: (vx: number, vy: number, up: number) => void;
}): City => ({
  height: floor.height,
  wet: land.wet,
  solid: land.solid,
  posts: land.posts,
  above: land.above,
  deck,
  under: (x, y) => soil().under(x, y),
  country: (x, y) =>
    openCountry(Boolean(land.at(x, y)), Boolean(land.coming(x, y)), beyond.now?.country(x, y) ?? false),
  bins: (x, y, room) => (stuff.now?.near(x, y, room) ?? []).filter((t) => isBin(t.name)),
  riding: () => {
    const { ride, laced } = walker().pose();
    return ridingAs(ride, laced);
  },
  trips: () => walker().pose().trips,
  people: walkers.people,
  child: (p) => child(p) ?? true,
  grove: (x, y) => blocks.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`)?.grove,
  his: {
    push,
    wobbles: (side) => {
      walker().rams(0.7, 2.5, side);
    },
    spills,
    lies: () => walker().pose().flung !== null,
  },
});
