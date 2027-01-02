import { left } from "../saves/game-left.ts";
import { gained, keptAt, lost, type Own, opened, type Shelf } from "./garage.ts";

const KEY = "garage";
let has: Shelf = opened(localStorage.getItem(KEY));
const keeps = (next: Shelf): void => {
  has = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(has));
  } catch (e) {
    console.warn("no room for his rides", String(e));
  }
};
export const shelf: {
  asks: string | null;
  lends: Own | null;
  sees: (models: readonly string[]) => readonly [number, number] | null;
  has: (id: string) => boolean;
  of: (id: string) => Own | null;
  all: (id: string) => readonly Own[];
  gains: (got: Own) => boolean;
  loses: (one: Own) => void;
  kept: (house: string) => Own | null;
} = {
  asks: null,
  lends: null,
  sees: () => null,
  has: (id) => id in has,
  of: (id) => has[id]?.at(-1) ?? null,
  all: (id) => has[id] ?? [],
  gains: (got) => {
    const next = gained(has, got);
    if (next.has === has || left.now) return false;
    keeps(next.has);
    return next.first;
  },
  loses: (one) => {
    const next = lost(has, one);
    if (next !== has && !left.now) keeps(next);
  },
  kept: (house) => keptAt(has, house),
};
