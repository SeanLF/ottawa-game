// @ts-nocheck
import { onto } from "../games/zombies/onto.ts";
import { library } from "../games/zombies/recorded.ts";
import { bake } from "../people/bakes.ts";

/** A Mountie who salutes: the recorded take (Mesh2Motion, CC0) on every body of the crowd, its slow end played faster. Run: node src/you/hails.ts <folder of the models> <folder of the recordings> <out folder> */
const [folk, from, out] = process.argv.slice(2),
  UP = 40,
  LAST = 112,
  HASTE = 2.5,
  own = await library(from)("salute"),
  when = [
    ...Array.from({ length: UP }, (_, k) => k),
    ...Array.from({ length: Math.floor((LAST - UP) / HASTE) + 1 }, (_, k) => Math.round(UP + k * HASTE)),
  ],
  list = when.map((k) => own.at(k)),
  stands = list[0].foot_l.p.clone().add(list[0].foot_r.p).multiplyScalar(0.5).setY(0);
bake(
  "hails-1",
  { salutes: { frames: list.length, fps: 30, speed: 0 } },
  (body) => {
    const put = onto(body);
    return { pose: (_, k) => put(list[k], own, stands) };
  },
  folk,
  out,
);
