import { solidOf } from "../core/blocks.ts";
import type { SolidSource } from "../core/solids.ts";
import type { Firm } from "./sink.ts";

const BARS = new Set<Firm["kind"]>(["post", "rail"]);
export const porchSolid = (firm: readonly Firm[]): SolidSource =>
  solidOf(
    firm,
    () => true,
    ({ kind }) => BARS.has(kind),
  );
