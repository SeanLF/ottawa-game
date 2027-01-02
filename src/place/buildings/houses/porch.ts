import { solidOf } from "../../../base/core/blocks.ts";
import type { SolidSource } from "../../../base/core/solids.ts";
import type { Firm } from "./sink.ts";

const BARS = new Set<Firm["kind"]>(["post", "rail"]);
export const porchSolid = (firm: readonly Firm[]): SolidSource =>
  solidOf(
    firm,
    () => true,
    ({ kind }) => BARS.has(kind),
  );
