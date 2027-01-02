import { me, uni } from "../../base/core/runtime-globals.ts";
import { manners } from "../../place/street/street-life/manners.ts";
import { taken } from "../player/current-vehicle.ts";
import { whoOf } from "./drivers.ts";
import type { guards } from "./guards.ts";
import type { wanted } from "./law-enforcement.ts";
import { roams, type Turn } from "./police-frame.ts";
import { minded } from "./stealable-things.ts";
import type { TheftState } from "./theft-state.ts";
import type { Site } from "./theft-types.ts";
import type { trafficOffences } from "./traffic-offences.ts";
import type { vehicleImpacts } from "./vehicle-impacts.ts";
import { rides } from "./vehicle-theft.ts";

interface Needs {
  site: Site;
  lesson: { readonly on: boolean };
  posts: ReturnType<typeof guards>;
  did: (...deed: Parameters<ReturnType<typeof wanted>["did"]>) => void;
  runsOver: ReturnType<typeof vehicleImpacts>["runsOver"];
  minds: ReturnType<typeof trafficOffences>["minds"];
  tested: ReturnType<typeof trafficOffences>["tested"];
}

export const roadConduct = (state: TheftState, { site, lesson, posts, did, runsOver, minds, tested }: Needs) => {
  let noticed = -99;
  const spotted = (): void => {
    const own = taken.now,
      t = uni.uT.value,
      deed =
        own && state.sort === "own" ? (whoOf(own.model).officer ? "cruiser" : rides.takes[own.model].deed) : undefined;
    if (
      !deed ||
      t - noticed < manners.radar.again ||
      !(posts.watched().seen || site.street()?.patrol(me, manners.radar.sees))
    )
      return;
    noticed = t;
    did(deed, true);
  };
  return ({ out, here, pose }: Turn): void => {
    if (out && here && roams() && !lesson.on) runsOver(pose);
    if (out && here && minded() && !lesson.on) {
      minds(pose);
      tested(pose);
      spotted();
    }
  };
};
