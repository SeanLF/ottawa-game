import { solidOf } from "../../../base/core/block-solids.ts";
import type { SolidSource } from "../../../base/core/solid-registry.ts";
import type { Firm } from "./mesh-builder.ts";

const BARS = new Set<Firm["kind"]>(["post", "rail"]);
export const porchSolid = (firm: readonly Firm[]): SolidSource =>
  solidOf(
    firm,
    () => true,
    ({ kind }) => BARS.has(kind),
  );
