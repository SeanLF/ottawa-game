import shapes from "../../../public/trees/shapes.json" with { type: "json" };
import { KINDS, type Kind } from "../../place/nature/plants/kinds.ts";
import type { Exhibit } from "./items-layout.ts";
import type { Source } from "./items-source.ts";

const HIGH = 10;

export const treeSource: Source = {
  name: "tree",
  list: async () =>
    KINDS.map(
      (kind): Exhibit => ({
        id: `tree:${kind}`,
        name: kind,
        kind,
        group: "Trees",
        source: "tree",
        height: HIGH,
        radius: Math.max(1, HIGH * shapes[kind].wide),
      }),
    ),
  make: async (id) => {
    const kind = id.slice("tree:".length) as Kind;
    if (!KINDS.includes(kind)) throw new Error(`no tree ${id}`);
    const { treeOf } = await import("../../place/nature/plants/grove.ts");
    return treeOf(kind, HIGH, HIGH * shapes[kind].wide);
  },
};
