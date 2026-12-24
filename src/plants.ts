// @ts-nocheck
import { CELL, uni } from "./core";
import { year } from "./green/common";
import { cardsOf, drift, free, roomAt } from "./green/low";
import { edgesOf, sow } from "./green/trees";
export { forest } from "./green/trees";

export const plants = (tile, T, S, born, h0, mask, sort) => {
  const x0 = tile.i * CELL, y0 = tile.j * CELL, { edges, lawn, w } = edgesOf(mask);
  const sod = { lawn, w, ground: tile.ground, n: tile.n };
  tile.trees = [];
  tile.grove = sow(T, born, x0, y0, h0, edges, sort, (x, y) => roomAt(sod, x, y));
  tile.grove.low = drift(S, T, born, x0, y0, h0, edges, sod);
  if (!S.length) return;
  tile.low = cardsOf(tile.grove.low);
  tile.trees.push(tile.low);
  tile.group.add(tile.low);
  tile.group.addEventListener("removed", () => free(tile.low));
};
export const showPlants = (tile, far) => { if (tile.low) tile.low.visible = far < 212 && year.value.x < 0.6 && uni.uWave.value.z > 1; };
