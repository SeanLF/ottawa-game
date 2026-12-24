import type * as THREE from "three";
import { floats } from "./core";
import { lock, type Row } from "./water/locks";
import { parse, raise } from "./water/shore";
import { built } from "./water/stone";
import { surface } from "./water/surface";
import { heap } from "./water/sweep";

interface Data { pond?: string; pondIndex?: string; shore?: string; locks?: number[][] }
export const water = (group: THREE.Group, d: Data) => {
  if (d.pond && d.pondIndex) group.add(surface(floats(d.pond), floats(d.pondIndex)));
  const h = heap();
  for (const run of parse(d.shore ? floats(d.shore) : new Float32Array())) raise(h, run);
  for (const row of d.locks ?? []) lock(h, row as Row);
  if (h.index.length) group.add(built(h));
};
