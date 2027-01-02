import { cityOf } from "../../base/city-styles/city.ts";
import { past } from "../../base/core/old-city-check.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { note } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";
import { busTake, helmed } from "../../life/public-transport/bus-takeover.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import { workModel } from "../../place/street/street-life/works.ts";
import { tiny, years } from "../character/current-character.ts";
import { taken, worn } from "../player/current-vehicle.ts";
import { leaving } from "../player/dismount-request.ts";
import { SLOW } from "../player/getout.ts";
import type { Vehicle } from "../player/move.ts";
import { small } from "../player/shrink-state.ts";
import { shelf } from "./garage-storage.ts";
import type { wanted } from "./law-enforcement.ts";
import { roams, type Turn } from "./police-frame.ts";
import { kept, keeps as notes, read as readUnder, write as writeUnder } from "./saved-ride.ts";
import type { takingVehicles } from "./taking-vehicles.ts";
import { SHOW } from "./theft-limits.ts";
import type { TheftState } from "./theft-state.ts";
import type { Site } from "./theft-types.ts";
import type { hoist } from "./tow-lift.ts";
import type { vehicleImpacts } from "./vehicle-impacts.ts";
import { rides } from "./vehicle-theft.ts";

interface Needs {
  site: Site;
  leave: (roll?: { vx: number; vy: number }) => void;
  did: (...deed: Parameters<ReturnType<typeof wanted>["did"]>) => void;
  strong: ReturnType<typeof hoist>;
  take: ReturnType<typeof takingVehicles>["take"];
  brings: ReturnType<typeof takingVehicles>["brings"];
  bodyOf: ReturnType<typeof vehicleImpacts>["bodyOf"];
  rams: ReturnType<typeof vehicleImpacts>["rams"];
}

const savesRide = (state: TheftState) => {
  let noted: string | null | undefined;
  return (): void => {
    if (noted === undefined) {
      noted = kept();
      const was = taken.now ? null : readUnder(noted, world.get().ride, (model) => rides.takes[model]?.ride);
      if (was) {
        taken.now = was.mount;
        state.sort = was.own ? "own" : "took";
      }
    }
    const text = writeUnder(taken.now, state.sort === "own");
    if (text !== noted) {
      noted = text;
      notes(text);
    }
  };
};

const stopsToLeave = ({ leave }: Needs, { pose }: Turn): void => {
  if (leaving.brake && leaving.brake !== pose.ride) {
    leaving.brake = null;
    leaving.then = null;
  }
  if (leaving.brake && pose.ride === leaving.brake && Math.abs(pose.speed) <= SLOW) {
    const then = leaving.then;
    leaving.brake = null;
    leaving.then = null;
    if (taken.now) leave();
    world.set({ ride: "walk" });
    then?.();
  }
};
const hoists = ({ strong }: Needs, { dt, pose }: Turn): void => {
  if (strong.holds())
    strong.step(
      dt,
      pose,
      years().size,
      tiny() && !pose.ride && !pose.sits && !small.led && !me.indoors && roams() && !past() && !me.dream,
      uni.uT.value,
    );
};
const fitsRide = (state: TheftState, { leave }: Needs, { own, pose }: Turn): void => {
  if (own && workModel(own.model) && !cityOf(world.get().style).works) world.set({ ride: "walk" });
  if (own && world.get().ride !== own.ride) leave();
  state.last = pose;
};
const answersCalls = (state: TheftState, { site, take, brings }: Needs, { out, pose }: Turn): void => {
  if (shelf.asks !== null || shelf.lends) brings(out);
  if (offered.carried) site.street()?.ready(busTake.coach.id);
  if (helmed.asks && !pose.sits && site.street()?.ready(busTake.coach.id)) {
    const bus = helmed.asks;
    helmed.asks = null;
    state.near = { x: me.x, y: me.y, bus };
    take();
  }
};
const pullsOut = (state: TheftState, { leave, did, bodyOf }: Needs, { dt, own, pose }: Turn): void => {
  const { pulls, calls } = state.robbed.step(
    dt,
    own && pose.ride
      ? { x: me.x, y: me.y, wide: bodyOf(pose.ride as Vehicle).wide, speed: Math.abs(pose.speed) }
      : null,
  );
  if (calls) did("cruiser", true);
  if (pulls && taken.now) {
    const { says } = rides.takes[taken.now.model];
    leave();
    world.set({ ride: "walk" });
    note({ symbol: "", says: `They pulled you out of the ${says}` }, SHOW * 2);
  }
};
const rams = (state: TheftState, needs: Needs, { dt, pose, crowd }: Turn): void => {
  if (pose.ride !== state.rode) {
    state.rode = pose.ride;
    worn.now = 0;
  }
  if (pose.ride && roams() && crowd) {
    state.gun?.teach();
    needs.rams(crowd, pose.ride as Vehicle, pose.speed, dt);
  }
  if (jet.now) state.gun?.teach();
};

export const rideUpkeep = (state: TheftState, needs: Needs) => {
  const still = new URLSearchParams(location.search).has("still"),
    saves = savesRide(state);
  return {
    remembers: (): void => {
      if (!still && needs.site.street()) saves();
    },
    stopsToLeave: (turn: Turn): void => stopsToLeave(needs, turn),
    hoists: (turn: Turn): void => hoists(needs, turn),
    fitsRide: (turn: Turn): void => fitsRide(state, needs, turn),
    answersCalls: (turn: Turn): void => answersCalls(state, needs, turn),
    pullsOut: (turn: Turn): void => pullsOut(state, needs, turn),
    rams: (turn: Turn): void => rams(state, needs, turn),
  };
};
