import type * as THREE from "three";
import { CELL, uni } from "../../../base/core/runtime-globals.ts";
import type { Pixels } from "../../../base/drawing/pixels.ts";
import { turfOf } from "./grass-coverage.ts";
import { cardsOf, drift, free, roomAt, unpack } from "./ground-cover.ts";
import { seat } from "./ground-sampling.ts";
import { ROW, year } from "./plant-beds.ts";
import type { Wall } from "./plant-collision-walls.ts";
import { parse, plotOf } from "./shrubs.ts";
import { thicket } from "./thickets.ts";
import { edgesOf, type Grove, sow } from "./trees.ts";

export { fineTrees, forest, sprout } from "./trees.ts";

import { covered, type Taken, without } from "../../sport/rinks/rink-clearance.ts";

interface Plot {
  i: number;
  j: number;
  n: number;
  ground: Float32Array;
  group: THREE.Group;
  shade: Float32Array;
  tall: Float32Array;
}
export const plants = (
  { i, j, n, ground, group, shade, tall }: Plot,
  T: Float32Array,
  bush: Float32Array,
  born: number,
  h0: number,
  mask: Pixels,
  sort: Float32Array,
  stone: { pave: Uint8Array; drive: Uint8Array; kerb: number } | null,
  shrubs = "",
  scatter = "",
  walls: readonly Wall[] = [],
  rink: Taken | null = null,
): { grove: Grove; low: THREE.Mesh | null } => {
  const x0 = i * CELL,
    y0 = j * CELL,
    { edges, lawn: grown, w } = edgesOf(mask),
    hard = covered(x0, y0, CELL),
    lawn = hard
      ? grown.map((v, k) =>
          v && hard(x0 + (((k % w) + 0.5) / w) * CELL, y0 + ((Math.floor(k / w) + 0.5) / w) * CELL) ? 0 : v,
        )
      : grown,
    sod = { lawn, w, ground, n },
    S = without(scatter ? unpack(scatter, x0, y0, sod) : bush, 4, rink);
  T = T.map((v, k) => (k % 6 === 2 ? seat(sod, T[k - 2] - x0, T[k - 1] - y0, 0.3).z : v));
  const { plot, trees: young, sort: sorts } = parse(shrubs, born, x0, y0, sod, walls),
    saplings = new Float32Array(young),
    trees = without(saplings, 6, rink),
    kinds = without(new Float32Array(sorts), 1, rink, saplings, 6),
    more = kinds.length > 0;
  plot.rows = without(plot.rows, ROW, rink);
  plot.count = plot.rows.length / ROW;
  const grove = sow(
    more ? new Float32Array([...T, ...trees]) : T,
    born,
    x0,
    y0,
    h0,
    edges,
    more ? new Float32Array([...Array.from({ length: T.length / 6 }, (_, k) => sort[k] ?? 0), ...kinds]) : sort,
    (x, y) => roomAt(sod, x, y),
  );
  grove.plot = plot;
  grove.bank = plotOf(
    x0 + CELL / 2,
    y0 + CELL / 2,
    thicket({ ...sod, tall }, x0, y0, (u, v) =>
      shade[Math.round(v / 2) * n + Math.round(u / 2)] > 0.2 || rink?.(x0 + u, y0 + v) ? 0 : roomAt(sod, u, v) / 16,
    ),
    born,
  );
  grove.low = drift(
    S,
    T,
    born,
    x0,
    y0,
    h0,
    edges,
    stone ? { ...sod, lawn: turfOf(lawn, stone.pave, stone.drive, stone.kerb) } : sod,
  );
  if (!S.length) return { grove, low: null };
  const low = cardsOf(grove.low);
  group.add(low);
  group.addEventListener("removed", () => free(low));
  return { grove, low };
};
export const showPlants = (tile: { low: THREE.Mesh | null }, far: number) => {
  if (tile.low) tile.low.visible = far < 212 && year.value.x < 0.6 && uni.uWave.value.z > 1;
};
