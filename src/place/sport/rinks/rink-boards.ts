import { type SolidSegment, segmentSolid } from "../../../base/core/solid-volume.ts";
import { type Loop, outward, type Point, pointOn } from "./loop-paths.ts";
import rules from "./rinks.json" with { type: "json" };

interface Form {
  thick: number;
  tall: number;
  level: number;
  ground: (x: number, y: number) => number;
  skip: (mid: number) => boolean;
}
export interface Board {
  solid: SolidSegment;
  along: [number, number];
}
export const boardsOf = (loop: Loop, { thick, tall, level, ground, skip }: Form): Board[] => {
  const n = Math.round(loop.long),
    panels: Board[] = [],
    at = (v: number): Point => {
      const [x, y] = pointOn(loop, v),
        [ox, oy] = outward(loop, v);
      return [x + (ox * thick) / 2, y + (oy * thick) / 2];
    };
  for (let k = 0; k < n; k += 1) {
    const s = (k * loop.long) / n,
      t = ((k + 1) * loop.long) / n;
    if (skip((s + t) / 2)) continue;
    const a = at(s),
      b = at(t),
      bottom = Math.min(ground(...a), ground(...b), level) - rules.edge.below;
    panels.push({ along: [s, t], solid: segmentSolid(a, b, thick / 2, { bottom, top: level + tall }) });
  }
  return panels;
};
