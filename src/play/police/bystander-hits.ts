import { uni } from "../../base/core/runtime-globals.ts";
import { aftermath } from "../../life/people/aftermath.ts";
import { rowOf } from "../../life/people/clothes.ts";
import type { Person } from "../../life/people/person.ts";
import { mayFall } from "../../place/street/street-life/unseated.ts";
import { young } from "../character/current-character.ts";
import { oath } from "./officer-costume.ts";
import { leapt, ram } from "./ram.ts";
import type { TheftState } from "./theft-state.ts";
import type { Site } from "./theft-types.ts";
import { hittable, type vehicleImpacts } from "./vehicle-impacts.ts";
import type { Spot } from "./vehicle-theft.ts";
import { byGrave } from "./war-memorial.ts";

interface Needs {
  site: Site;
  falls: ReturnType<typeof vehicleImpacts>["falls"];
  unhorsed: ReturnType<typeof vehicleImpacts>["unhorsed"];
}

export const bystanderHits = (state: TheftState, { site, falls, unhorsed }: Needs) => ({
  rolled: (p: Person, from: Spot, wide: number, vx: number, vy: number): boolean => {
    const crowd = site.crowd();
    if (!crowd || state.gun?.fallen(p) || aftermath.suffers(p) || (state.alighted.get(p) ?? 0) > uni.uT.value)
      return false;
    if (wide && state.gun?.taught() && hittable(crowd, p, byGrave(p)) && !crowd.parts.get(p)?.dog) {
      falls(p, vx, vy);
      return true;
    }
    const to = leapt({ ...from, face: Math.atan2(vy, vx) }, { front: 0, rear: 0, wide }, p);
    if (Math.hypot(to.x - p.x, to.y - p.y) < ram.rolls.leaps && site.free(to.x, to.y)) Object.assign(p, to);
    return false;
  },
  tipped: (box: object, vx: number, vy: number): boolean => {
    const street = site.street(),
      crowd = site.crowd(),
      r = street?.rides.find((o) => o === box);
    if (
      !street ||
      !crowd ||
      !r ||
      young() ||
      oath() ||
      !state.gun?.taught() ||
      byGrave(r) ||
      !mayFall(r, r.rider !== null && !!rowOf(street.who(r)).spared)
    )
      return false;
    const who = unhorsed(
      street,
      crowd,
      r,
      { x: r.x, y: r.y, face: Math.atan2(vy, vx) },
      { front: 0, rear: 0, wide: r.wide },
    );
    if (who) falls(who, vx, vy);
    return who !== null;
  },
});
