import type * as THREE from "three";
import { floats } from "./core";
import { benched, places, plant } from "./water/garden";
import { settle } from "./water/settle";
import { meet } from "./water/gates";
import { lock, type Row } from "./water/locks";
import { parse, raise } from "./water/shore";
import { built } from "./water/stone";
import { surface } from "./water/surface";
import { heap } from "./water/sweep";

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
