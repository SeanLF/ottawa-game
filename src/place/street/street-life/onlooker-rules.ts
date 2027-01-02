import { fraction } from "../../../base/core/hash-noise.ts";
import rules from "./onlookers.json" with { type: "json" };

export const admires = (own: number, far: number): "greets" | "films" | null =>
  far > rules.far || fraction(own, 0.3819660113) >= rules.share
    ? null
    : fraction(own, 0.8660254038) < rules.films
      ? "films"
      : "greets";
