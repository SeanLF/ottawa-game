import type { Kind } from "../design/item-kind.ts";
import data from "./items.json" with { type: "json" };

export interface Entry {
  index: number;
  kind: Kind;
  title: string;
  group: string;
}
const printed: ReadonlySet<string> = new Set(data.printed),
  shapeOf = (kind: Kind): string => kind.looks[0].parts[0]?.[0] ?? kind.name,
  family = (kind: Kind): string => shapeOf(kind).split("@")[0],
  lookOf = (kind: Kind): string =>
    printed.has(kind.name) ? family(kind) : JSON.stringify(kind.looks.map(({ parts }) => parts));
export const catalog = (kinds: readonly Kind[], words: ReadonlyMap<number, readonly string[]>): Entry[] => {
  const named = Map.groupBy(kinds, ({ name }) => name),
    seen = new Set<string>();
  return kinds.flatMap((kind, index) => {
    const look = lookOf(kind);
    if (seen.has(look) || (printed.has(kind.name) && words.has(index))) return [];
    seen.add(look);
    const shape = family(kind),
      group = data.groups.find(({ shapes }) => shapes?.includes(shape))?.name ?? "";
    return [{ index, kind, group, title: named.get(kind.name)!.length > 1 || group ? shape : kind.name }];
  });
};
