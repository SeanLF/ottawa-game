import { newId } from "../../base/core/id.ts";
import type { Store } from "../../interface/app/save-handover.ts";
import names from "./names.json" with { type: "json" };
import type { Character, Shelf } from "./rules.ts";

export const character = (games: readonly Character[] = []): Character => {
  const free = names.filter((n) => !games.some((g) => g.name === n)),
    from = free.length ? free : names;
  return { id: newId(), name: from[Math.floor(Math.random() * from.length)], begun: Date.now() };
};
export const staged = (store: Store, keys: readonly string[]) => {
  const values = new Map(keys.map((k) => [k, store.getItem(k)]));
  return {
    values,
    getItem: (k: string) => values.get(k) ?? null,
    setItem: (k: string, v: string) => {
      values.set(k, v);
    },
    removeItem: (k: string) => {
      values.set(k, null);
    },
  };
};
export const commit = (store: Store, next: ReadonlyMap<string, string | null>): void => {
  const was = new Map(
    [...next.keys()].map((k) => [k, store.getItem(k)] as const).filter(([k, v]) => v !== next.get(k)),
  );
  const put = (values: ReadonlyMap<string, string | null>): void => {
    for (const k of was.keys()) store.removeItem(k);
    for (const k of was.keys()) {
      const v = values.get(k);
      if (v != null) store.setItem(k, v);
    }
  };
  try {
    put(next);
  } catch (e) {
    put(was);
    throw e;
  }
};
export const fitted = (next: Shelf, write: (s: Shelf) => void): Shelf => {
  let all = next.all;
  while (true) {
    try {
      write({ ...next, all });
      return { ...next, all };
    } catch (e) {
      const oldest = [...all].reverse().find((s) => s.auto && s.picture);
      if (!oldest) throw e;
      all = all.map((s) => (s === oldest ? { ...s, picture: "" } : s));
    }
  }
};
