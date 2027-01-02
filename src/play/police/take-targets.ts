import { me, uni } from "../../base/core/runtime-globals.ts";
import { hush } from "../../base/core/ui-store.ts";
import { jet, jets } from "../../life/aircraft/parked-aircraft.ts";
import { fare } from "../../place/buildings/old-town/tram-boarding.ts";
import { boatRules } from "../../place/nature/water/boat-rules.ts";
import type { waterside } from "../../place/nature/water/boaters.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import { taken } from "../player/current-vehicle.ts";
import { rules } from "./law.ts";
import type { wanted } from "./law-enforcement.ts";
import type { Turn } from "./police-frame.ts";
import { empty, mountOf, thing } from "./stealable-things.ts";
import type { TheftState } from "./theft-state.ts";
import type { Prize, Site } from "./theft-types.ts";
import { meant, rides } from "./vehicle-theft.ts";

interface Needs {
  site: Site;
  law: ReturnType<typeof wanted>;
  boats: { canal: () => Awaited<ReturnType<typeof waterside>> | null } | undefined;
  offers: () => Prize[];
}

export interface Sight {
  was: TheftState["near"];
  wasBoat: TheftState["nearBoat"];
  plane: string | null;
  other: boolean;
}

const same = (a: Prize | null, b: Prize): boolean => a !== null && thing(a) === thing(b);

type Eye = Parameters<typeof meant>[0];

const findsRide = (state: TheftState, { law, offers }: Needs, turn: Turn, eye: Eye): void => {
  const { crowd, pose, here, ready } = turn,
    was = state.near,
    riders = law.riders(),
    known = (all: Prize[]): Prize[] =>
      all.map((p) => (was && same(was, p) ? Object.assign(was, { x: p.x, y: p.y }) : p));
  state.near =
    ready &&
    here &&
    !offered.carried &&
    !state.wagon &&
    !jet.now &&
    !pose.sits &&
    !law.held() &&
    pose.speed < rules.swift
      ? (meant(eye, known(offers()), rides.reach, was) ??
        meant(eye, known(riders.map((rider): Prize => ({ x: rider.x, y: rider.y, rider }))), rides.leaps, was))
      : null;
  taken.near = state.near
    ? mountOf(state.near)
    : riders.length || crowd?.herd.length
      ? { ride: "horse", model: "horse", paint: "" }
      : null;
};
const findsBoat = (state: TheftState, { law, boats }: Needs, { pose, here, ready }: Turn, eye: Eye): void => {
  state.nearBoat =
    ready && here && !state.near && !pose.ride && !pose.sits && !offered.carried && !law.held()
      ? meant(eye, boats?.canal()?.offers(me.x, me.y) ?? [], boatRules.reach, state.nearBoat)
      : null;
};
const findsPlane = (state: TheftState, { law }: Needs, { pose, here, ready, roofed }: Turn): string | null =>
  ready &&
  (here || jet.now || roofed) &&
  !state.near &&
  !state.nearBoat &&
  !offered.carried &&
  !pose.ride &&
  !pose.sits &&
  !law.held()
    ? jets.hint()
    : null;
const offersFare = (state: TheftState, { site }: Needs, { pose }: Turn): void => {
  const cab = state.near?.ride,
    place = cab?.team && !pose.ride && !empty(state.near as Prize) ? rides.takes[cab.model].seat : undefined;
  offered.fare =
    cab && place && (place.x === 0 || (cab.team?.sits.length ?? 0) < 2)
      ? () =>
          fare(
            cab,
            place,
            me,
            () => site.street()?.rides.includes(cab) === true && cab.team?.gone === false && cab.team.sits.length > 0,
          )
      : null;
};

export const takeTargets = (state: TheftState, needs: Needs) => {
  let aboard: string | null = null;
  const sight: Sight = { was: null, wasBoat: null, plane: null, other: false };
  return (turn: Turn): Sight => {
    const eye = { x: me.x, y: me.y, look: me.look };
    sight.was = state.near;
    findsRide(state, needs, turn, eye);
    sight.wasBoat = state.nearBoat;
    findsBoat(state, needs, turn, eye);
    const plane = findsPlane(state, needs, turn);
    if (!plane && aboard && !offered.ride) hush();
    sight.plane = plane;
    sight.other = plane !== aboard;
    aboard = plane;
    offered.prize = state.near !== null || state.nearBoat !== null;
    if (state.near) state.lately = { prize: state.near, t: uni.uT.value };
    offersFare(state, needs, turn);
    return sight;
  };
};
