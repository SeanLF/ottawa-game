import { ShapeUtils, Vector2 } from "three";
import { banked, levelled } from "./bank.ts";
import { basined, docked, ring } from "./dock.ts";
import { inTown } from "./limits.ts";
import type { Net, Strip } from "./net.ts";
import { bridges, dug, quayed } from "./quay.ts";
import { lines as tracks } from "./railway.ts";

type Height = (x: number, y: number) => number | null;
/** What the far ring (src/far) shows of the 1890s. The tables are those of its pieces, but in metres on the map. */
export interface Afar {
  /** The heights of a piece of ground with its south-west corner at x, y, one every 16 m; null where nothing was different. */ soil: (
    x: number,
    y: number,
    own: Float32Array,
    height: Height,
  ) => Float32Array | null;
  /** Streets and railways: two ends, half the width times 40, and the kind. */ lines: Float32Array;
  /** Water as triangles: a corner, the kind, and nothing. */ hard: Float32Array;
}
const STEP = 16,
  SPAN = 128,
  CELL = 128,
  STREET = 0,
  TRACK = 1,
  WATER = 3,
  BED = 2.3,
  WIDTHS = 40,
  PACES = 4;
/** The grade of a railway is left out: at one height every 16 m it would come out as a row of teeth. */
const earlier = (height: Height): Height => {
  const flat = docked(levelled(height));
  return (x, y) => {
    const z = flat(x, y);
    return z === null ? null : dug(x, y, z);
  };
};
const soil: Afar["soil"] = (x0, y0, own, height) => {
  const n = Math.sqrt(own.length),
    many = SPAN / STEP,
    low = earlier(height);
  let out: Float32Array | null = null;
  for (let b = 0; b < n; b += many)
    for (let a = 0; a < n; a += many) {
      const i = Math.floor((x0 + a * STEP) / CELL),
        j = Math.floor((y0 + b * STEP) / CELL);
      if (!banked(i, j) && !basined(i, j) && !quayed(i, j)) continue;
      out ??= Float32Array.from(own);
      for (let v = b; v < b + many; v += 1)
        for (let u = a; u < a + many; u += 1)
          out[v * n + u] = low(x0 + (u + 0.5) * STEP, y0 + (v + 0.5) * STEP) ?? own[v * n + u];
    }
  return out;
};
/** Beyond the town src/old/fields.ts paints the roads. */
export const afar = ({ kept, lost }: Net): Afar => {
  const roads: Strip[] = [...kept, ...lost].filter(([ax, ay, bx, by]) => inTown((ax + bx) / 2, (ay + by) / 2)),
    over = bridges.map(({ half, line: [ax, ay, bx, by] }): Strip => [ax, ay, bx, by, half]);
  const rails = tracks.flatMap((line) => {
      const some = line.filter((_, k) => k % PACES === 0 || k === line.length - 1);
      return some.slice(1).map((b, k): Strip => [some[k].x, some[k].y, b.x, b.y, BED]);
    }),
    rows = (list: readonly Strip[], kind: number): number[] =>
      list.flatMap(([ax, ay, bx, by, half]) => [ax, ay, bx, by, half * WIDTHS, kind]);
  return {
    soil,
    lines: Float32Array.from([...rows([...roads, ...over], STREET), ...rows(rails, TRACK)]),
    hard: Float32Array.from(
      ShapeUtils.triangulateShape(
        ring.map(([x, y]) => new Vector2(x, y)),
        [],
      )
        .flat()
        .flatMap((k) => [...ring[k], WATER, 0]),
    ),
  };
};
