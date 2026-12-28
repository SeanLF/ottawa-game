import departments from "../inside/departments.json" with { type: "json" };
import fittings from "../inside/fittings.json" with { type: "json" };
import places from "../inside/places.json" with { type: "json" };
import stalls from "../inside/stalls.json" with { type: "json" };
import type { Source } from "./items-source.ts";

type Size = readonly number[];
const GROUP = "Rideau Centre",
  spacing = (size: Size, high: number) => ({
    radius: Math.max(0.25, Math.max(...size.slice(0, 2)) / 2),
    height: high,
  }),
  row = (id: string, name: string, size: Size, high: number) => ({
    id,
    name: name.replaceAll("_", " "),
    kind: name,
    group: GROUP,
    source: "inside" as const,
    ...spacing(size, high),
  }),
  fittingsOf = Object.entries(fittings).map(([kind, { size }]) => row(`inside:fitting:${kind}`, kind, size, 1.4)),
  stallsOf = Object.entries(stalls.goods).map(([kind, { size }]) => row(`inside:stall:${kind}`, kind, size, 3)),
  kitOf = places.kit.map(({ id, size }) => row(`inside:kit:${id}`, id, size, Math.max(1, size[1]))),
  legendOf = Object.values(departments.legend).map(({ id }) => row(`inside:legend:${id}`, id, [1.2, 1.2], 1.5)),
  seen = new Set<string>(),
  unique = [...fittingsOf, ...stallsOf, ...kitOf, ...legendOf].filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });

export const insideSource: Source = {
  name: "inside",
  list: async () => unique,
};
