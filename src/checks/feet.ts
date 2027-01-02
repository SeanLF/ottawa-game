import feet from "../../builder/feet-1.json" with { type: "json" };
import type { Post } from "../base/core/body-collision.ts";
import { type Hull, hullsOf, roundsOf } from "../base/core/hull-slicing.ts";
import type { Kind } from "../base/design/item-kind.ts";
import { standing } from "../place/street/furniture/random-picks.ts";
import type { Row } from "../place/street/furniture/shape-catalogue.ts";
import type { Drawn } from "./drawn.ts";

export type Foot = [out: number, side: number, r: number];
const LEAST = 0.05,
  cm = (v: number): number => Math.round(v * 100) / 100 + 0;
const round = ({ ring }: Hull): Foot[] =>
  roundsOf(ring).map(([out, side, r]) => [cm(out), cm(side), cm(Math.max(LEAST, r))]);
export const feetOf = (looks: readonly Drawn[]): Foot[] => hullsOf(looks.flat()).flatMap(round);

const KNOWN: Record<string, number[][]> = feet;
export const footed = (kinds: readonly Kind[], rows: readonly Row[]): (Post & { months: number; city: number })[] =>
  rows.flatMap((row) => {
    const { name, looks } = kinds[row[0]],
      [{ x, y, face, size, city, months }] = standing(kinds, [row]).items,
      c = Math.cos(face) * size,
      s = Math.sin(face) * size;
    return (KNOWN[name] ?? KNOWN[looks[0].parts[0]?.[0] ?? ""] ?? []).map(([out, side, r]) => ({
      x: x + c * out - s * side,
      y: y + s * out + c * side,
      r: r * size,
      city,
      months,
    }));
  });
