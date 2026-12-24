// @ts-nocheck
import { CELL, uni } from "./core";
import { year } from "./green/common";
import { seat } from "./green/ground";
import { cardsOf, drift, free, roomAt, unpack } from "./green/low";
import { parse } from "./green/shrubs";
import { edgesOf, sow } from "./green/trees";
export { forest } from "./green/trees";

export const plants = (tile, T, S, born, h0, mask, sort, shrubs = "", scatter = "") => {
  const x0 = tile.i * CELL, y0 = tile.j * CELL, { edges, lawn, w } = edgesOf(mask);
  const sod = { lawn, w, ground: tile.ground, n: tile.n };
  if (scatter) S = unpack(scatter, x0, y0, sod);
  tile.trees = [];
  T = T.map((v, k) => k % 6 === 2 ? seat(sod, T[k - 2] - x0, T[k - 1] - y0, 0.3).z : v);
  const { plot, trees, sort: kinds } = parse(shrubs, born, x0, y0, sod), more = kinds.length > 0;
  tile.grove = sow(more ? new Float32Array([...T, ...trees]) : T, born, x0, y0, h0, edges, more ? new Float32Array([...Array.from({ length: T.length / 6 }, (_, k) => sort[k] ?? 0), ...kinds]) : sort, (x, y) => roomAt(sod, x, y));
  tile.grove.plot = plot;
  tile.grove.low = drift(S, T, born, x0, y0, h0, edges, sod);
  if (!S.length) return;
  tile.low = cardsOf(tile.grove.low);
  tile.trees.push(tile.low);
  tile.group.add(tile.low);
  tile.group.addEventListener("removed", () => free(tile.low));
};
export const showPlants = (tile, far) => { if (tile.low) tile.low.visible = far < 212 && year.value.x < 0.6 && uni.uWave.value.z > 1; };
