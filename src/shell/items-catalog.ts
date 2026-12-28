import type { Kind } from "../design/item-kind.ts";
import { familyOf } from "../furniture/families.ts";
import data from "./items.json" with { type: "json" };

export interface Entry {
  index: number;
  kind: Kind;
  title: string;
  group: string;
  family: string;
}
const groups = data.groups as unknown as { name: string; shapes?: string[] }[],
  printed: ReadonlySet<string> = new Set(data.printed),
  shapeOf = (kind: Kind): string => kind.looks[0].parts[0]?.[0] ?? kind.name,
  lookOf = (kind: Kind): string =>
    printed.has(kind.name) ? shapeOf(kind) : JSON.stringify(kind.looks.map(({ parts }) => parts)),
  together = (entries: readonly Entry[]): Entry[] => {
    const done = new Set<Entry>(),
      out: Entry[] = [];
    for (const entry of entries) {
      if (done.has(entry)) continue;
      done.add(entry);
      out.push(entry);
      for (const next of entries)
        if (!done.has(next) && next.family === entry.family) {
          done.add(next);
          out.push(next);
        }
    }
    return out;
  };
export const catalog = (kinds: readonly Kind[], words: ReadonlyMap<number, readonly string[]>): Entry[] => {
  const named = Map.groupBy(kinds, ({ name }) => name),
    seen = new Set<string>();
  const entries = kinds.flatMap((kind, index): Entry[] => {
    const look = lookOf(kind);
    if (seen.has(look) || (printed.has(kind.name) && words.has(index))) return [];
    seen.add(look);
    const shape = shapeOf(kind),
      shaped = groups.find(({ shapes }) => shapes?.includes(shape))?.name ?? "",
      group = kind.sort ?? shaped;
    return [
      {
        index,
        kind,
        group,
        family: familyOf(shape) ?? shape,
        title: named.get(kind.name)!.length > 1 || shaped ? shape : kind.name,
      },
    ];
  });
  return together(entries);
};
