import shapes from "../../public/trees/shapes.json" with { type: "json" };
import { KINDS } from "../green/kinds.ts";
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
};
