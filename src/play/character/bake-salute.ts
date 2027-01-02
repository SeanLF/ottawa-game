import { bake } from "../../life/people/bakes.ts";
import { library } from "../games/zombies/motion-capture.ts";
import { onto } from "../games/zombies/pose-retargeting.ts";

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
