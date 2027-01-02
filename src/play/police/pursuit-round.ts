import { cityOf } from "../../base/city-styles/city.ts";
import { past } from "../../base/core/old-city-check.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { HELI } from "../../life/aircraft/helicopter-kinds.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";
import { weightOf } from "../../life/traffic/vehicle-weight.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import type { escorting } from "../air-combat/escort-mission.ts";
import type { hunting } from "../air-combat/helicopter-chase.ts";
import { young } from "../character/current-character.ts";
import { crouched } from "../player/crouch.ts";
import { rows, type Vehicle } from "../player/move.ts";
import { kit } from "../shops/owned-items.ts";
import type { cruisers } from "./cruisers.ts";
import type { drones } from "./drones.ts";
import { drones as fleet } from "./law.ts";
import type { wanted } from "./law-enforcement.ts";
import type { launches } from "./police-boat.ts";
import type { Turn } from "./police-frame.ts";
import { minded } from "./stealable-things.ts";
import type { TheftState } from "./theft-state.ts";
import type { Site } from "./theft-types.ts";
import type { vehicleImpacts } from "./vehicle-impacts.ts";
import type { Spot } from "./vehicle-theft.ts";
import { byGrave, GRAVE } from "./war-memorial.ts";

interface Beacon {
  x: number;
  y: number;
  tone?: string;
  name?: string;
  face?: number;
}
interface Needs {
  site: Site;
  law: ReturnType<typeof wanted>;
  air: ReturnType<typeof drones>;
  chopper: ReturnType<typeof hunting>;
  force: ReturnType<typeof escorting>;
  river: ReturnType<typeof launches>;
  cops: ReturnType<typeof cruisers>;
  bodyOf: ReturnType<typeof vehicleImpacts>["bodyOf"];
  beacons: { now: readonly Beacon[] };
}

const inSteel = ({ pose }: Turn): boolean => pose.ride !== null && rows[pose.ride as Vehicle].engine !== undefined;

const flies = ({ site, law, air }: Needs, { dt, out, pose }: Turn, noticed: number) =>
  air.step(dt, {
    seen: noticed,
    z: pose.z,
    leaves: minded() && !past() && !law.held() && !byGrave(me, GRAVE.far + fleet.shy) ? law.leaves() : 0,
    covered: !out || (site.above?.covered() ?? false),
  });
const hunts = ({ site, law, chopper }: Needs, { dt, out, pose }: Turn, noticed: number) =>
  chopper.step(dt, {
    z: pose.z,
    seen: noticed,
    covered: !out || (site.above?.covered() ?? false),
    leaves: minded() && !past() && !law.held() && !(jet.now && jet.now.kind < HELI && !jet.run.down) ? law.leaves() : 0,
  });
const scrambles = ({ law, force }: Needs, { dt, pose }: Turn) =>
  force.step(dt, {
    on: minded() && !past() && !young() && !law.held(),
    z: pose.z,
    leaves: law.leaves(),
    vx: pose.goes?.x ?? 0,
    vy: pose.goes?.y ?? 0,
  });
const launchLeaves = (law: Needs["law"], out: boolean): number => {
  if (!minded() || past() || law.held() || !out) return 0;
  return young() ? Number(law.tried()) : law.leaves();
};
const sets = ({ law, river }: Needs, { dt, out, pose }: Turn) =>
  river.step(dt, {
    leaves: launchLeaves(law, out),
    z: pose.z,
    face: pose.face,
    child: young(),
  });
const drives = (needs: Needs, turn: Turn, noticed: number, aloft: boolean, hisBoat: boolean | undefined) => {
  const { law, cops, bodyOf } = needs,
    { dt, out, pose } = turn,
    motor = inSteel(turn),
    hides = !out || me.lift > 6 || (offered.carried && !hisBoat) || jet.now !== null;
  return cops.step(dt, {
    leaves: minded() && !past() && cityOf(world.get().style).police.car && !law.held() ? law.leaves() : 0,
    also: aloft || law.sees(),
    z: pose.z,
    sits: motor ? "car" : pose.ride ? "light" : "foot",
    heavy: weightOf(pose.ride),
    body: bodyOf((pose.ride ?? "walk") as Vehicle),
    face: pose.face,
    vx: pose.goes?.x ?? 0,
    vy: pose.goes?.y ?? 0,
    gone: hides,
    seen: noticed,
  });
};
const looksOf = (turn: Turn) => {
  const { pose, own } = turn;
  return {
    ride: own ? `${own.model} ${own.paint}` : (pose.ride ?? ""),
    suit: inSteel(turn) || jet.now ? null : kit.lent() ? "lent" : (kit.worn() ?? "own"),
  };
};
const tells = (
  state: TheftState,
  { law }: Needs,
  { dt, here, pose, own }: Turn,
  looks: ReturnType<typeof looksOf>,
  above: Parameters<ReturnType<typeof wanted>["step"]>[1]["above"],
): void => {
  if (minded())
    law.step(dt, {
      looks,
      above,
      siege: state.gun?.siege() ?? null,
      here: here !== null,
      speed: pose.speed,
      riding: pose.ride !== null,
      carried: offered.carried || !!pose.sits,
      inside: jet.now !== null || (own !== null && rows[own.ride].engine !== undefined),
      robbed: state.robbed.angry(),
    });
  else law.drop(dt);
};

export const pursuitRound = (state: TheftState, needs: Needs) => {
  const { law, beacons } = needs;
  let flown: readonly Spot[] = [];
  return (turn: Turn): void => {
    const looks = looksOf(turn),
      noticed = crouched().seen * law.known(looks);
    const over = flies(needs, turn, noticed);
    const above = hunts(needs, turn, noticed),
      wing = scrambles(needs, turn);
    const sails = sets(needs, turn);
    const road = drives(needs, turn, noticed, over.seen || above.seen || sails.seen, sails.his),
      all = {
        seen:
          over.seen || above.seen || wing.seen || sails.seen || road.seen || road.told || (state.gun?.known() ?? false),
        knows: road.knows,
        hits: over.hits,
        arrows: [...over.arrows, ...above.arrows, ...wing.arrows, ...sails.arrows, ...road.arrows],
        held: sails.held ?? road.held,
      };
    tells(state, needs, turn, looks, all);
    const spots = [...over.spots, ...above.spots, ...wing.spots, ...sails.spots, ...road.spots];
    if (spots.length || flown.length) {
      beacons.now = [...beacons.now.filter((l) => !flown.includes(l)), ...spots];
      flown = spots;
    }
  };
};
