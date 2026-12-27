// @ts-nocheck
import { onto } from "../games/zombies/onto.ts";
import { library } from "../games/zombies/recorded.ts";
import { bake } from "../people/bakes.ts";

/** People who clap: the recorded take (Mesh2Motion, CC0) on every body of the crowd. Run: node src/tricks/claps.ts <folder of the models> <folder of the recordings> <out folder> */
const [folk, from, out] = process.argv.slice(2),
  LONG = 20,
  FPS = 30,
  own = await library(from)("clapping"),
  list = Array.from({ length: LONG }, (_, k) => own.at(k)),
  stands = list[0].foot_l.p.clone().add(list[0].foot_r.p).multiplyScalar(0.5).setY(0);
bake(
  "cheers-1",
  { claps: { frames: LONG, fps: FPS, speed: 0 } },
  (body) => {
    const put = onto(body);
    return { pose: (_, k) => put(list[k], own, stands) };
  },
  folk,
  out,
);
