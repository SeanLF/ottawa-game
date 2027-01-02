import { bake } from "../../life/people/bakes.ts";
import type { Body } from "../../life/people/pose.ts";
import { library } from "../games/zombies/motion-capture.ts";
import { onto } from "../games/zombies/pose-retargeting.ts";

const [folk, from, out] = process.argv.slice(2),
  LONG = 20,
  FPS = 30,
  own = await library(from)("clapping"),
  list = Array.from({ length: LONG }, (_, k) => own.at(k)),
  stands = list[0].foot_l.p.clone().add(list[0].foot_r.p).multiplyScalar(0.5).setY(0);
bake(
  "cheers-1",
  { claps: { frames: LONG, fps: FPS, speed: 0 } },
  (body: Body) => {
    const put = onto(body);
    return { pose: (_: string, k: number) => put(list[k], own, stands) };
  },
  folk,
  out,
);
