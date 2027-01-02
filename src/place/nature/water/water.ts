import type * as THREE from "three";
import { floats } from "../../../base/core/runtime-globals.ts";
import { heap } from "./extruded-banks.ts";
import { meet } from "./lock-gates.ts";
import { lock, type Row } from "./locks.ts";
import { settle } from "./seated-people.ts";
import { parse, raise } from "./shore-edges.ts";
import { built } from "./shore-meshes.ts";
import { benched, places, plant } from "./shore-plants.ts";
import { surface } from "./surface-material.ts";

interface Data {
  pond?: string;
  pondIndex?: string;
  shore?: string;
  locks?: number[][];
}
export const water = (group: THREE.Group, d: Data) => {
  const h = heap(),
    runs = parse(d.shore ? floats(d.shore) : new Float32Array());
  if (d.pond && d.pondIndex) group.add(surface(floats(d.pond), floats(d.pondIndex), runs));
  for (const run of runs) raise(h, run);
  plant(group, h, runs);
  settle(group, places(runs), benched(runs));
  for (const row of d.locks ?? []) {
    lock(h, row as Row);
    meet(row as Row);
  }
  if (h.index.length) group.add(built(h));
};
