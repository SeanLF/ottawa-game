import { happen } from "../../base/core/game-events.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";
import type { Parked } from "../../life/traffic/ride.ts";
import type { burningVehicles } from "./burning-vehicles.ts";
import type { damage } from "./damage.ts";
import { health } from "./health.ts";
import type { medics } from "./medics.ts";
import { roams, type Turn } from "./police-frame.ts";
import type { TheftState } from "./theft-state.ts";
import type { Site } from "./theft-types.ts";

interface Needs {
  site: Site;
  lesson: { readonly on: boolean };
  help: ReturnType<typeof medics>;
  dented: ReturnType<typeof damage>;
  smokes: ReturnType<typeof burningVehicles>["smokes"];
}

const PUT_OUT = 0.4;

const feeds = (state: TheftState, { help }: Needs): void => {
  if (jet.flames.length) {
    jet.flames = jet.flames.filter((f) => state.wrecks.has(f.of as Parked) && help.burns(f.of) > PUT_OUT);
    for (const f of jet.flames) f.left = help.burns(f.of);
  }
};
const nearFlames = (): boolean =>
  jet.flames.some((f) => Math.hypot(f.x - me.x, f.y - me.y) < health.flames.near * f.size);

export const fireRound = (state: TheftState, needs: Needs) => {
  const { site, lesson, help, dented, smokes } = needs;
  let singed = -99;
  return ({ out, pose }: Turn): void => {
    for (const [one] of state.wrecks) if (!site.street()?.parked.includes(one)) state.wrecks.delete(one);
    help.step(roams() && !lesson.on);
    feeds(state, needs);
    if (out && !pose.ride && me.lift < 1 && uni.uT.value - singed > health.flames.every && nearFlames()) {
      singed = uni.uT.value;
      happen("singed", undefined, health.flames.takes);
    }
    dented.step(roams());
    for (const p of jet.left) if (p.wreck) p.burns = help.burns(p);
    smokes();
  };
};
