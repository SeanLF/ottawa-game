import type { happen } from "../../base/core/game-events.ts";
import { heard } from "../../base/core/hearing.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";
import { dents, wronged } from "../../life/damage/dents-and-panes.ts";
import { jolted, standing } from "../../life/damage/parked-damage.ts";
import type { Traffic } from "../../life/traffic/traffic.ts";
import { isBoat } from "../../place/nature/water/boat-rules.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import { met as onHis } from "../player/bridge-levels.ts";
import { rows, type Vehicle } from "../player/move.ts";
import { wreckOf } from "./charges.ts";
import type { wanted } from "./law-enforcement.ts";
import { type Body, ram, under, wears } from "./ram.ts";
import { build } from "./ride-build.ts";
import { minded } from "./stealable-things.ts";
import type { TheftState } from "./theft-state.ts";
import type { Site } from "./theft-types.ts";
import { rides } from "./vehicle-theft.ts";

type Happened = Parameters<typeof happen>;
type Damaged = "sign" | "lamp" | "signal" | "fence" | "thing" | "mailbox" | "window" | "vehicle";

interface Needs {
  site: Site;
  law: ReturnType<typeof wanted>;
  lesson: { readonly on: boolean };
  did: (...deed: Parameters<ReturnType<typeof wanted>["did"]>) => void;
  broken: (deed: Damaged) => void;
  suffers: (much: number, into?: number) => void;
  bodyOf: (ride: Vehicle) => Body;
}

const CURB = 3.4,
  CITY: ReadonlySet<string> = new Set(["sign", "lamp", "signal", "fence", "thing", "mailbox"]);
const damaged = (kind: string): kind is Damaged => CITY.has(kind);

const pulledFromSeat = (state: TheftState, needs: Needs, kind: string): void => {
  const { site, did } = needs;
  const crowd = site.crowd(),
    z = site.ground(me.x, me.y),
    way = me.look - Math.PI / 2,
    to = { x: me.x + Math.cos(way) * CURB, y: me.y + Math.sin(way) * CURB },
    [id] = state.robbed.crew(kind, Math.floor(uni.uT.value)),
    who = crowd?.alight(id, { ...to, z, face: way + Math.PI }) ?? null;
  if (who) {
    state.robbed.lost(who, kind, who.own, kind);
    state.sound.shout(heard(who, me), id.startsWith("Female"));
  }
  did("ride", who !== null, kind);
};
const takes = (state: TheftState, needs: Needs, kind: string): boolean => {
  const { did } = needs;
  if (isBoat(kind)) return true;
  if (kind === "train") {
    did("ride", true, kind);
    return true;
  }
  if (offered.carried && !(kind in rides.takes)) {
    pulledFromSeat(state, needs, kind);
    return true;
  }
  return false;
};
const damages = (needs: Needs, what: Happened[0], kind: string): boolean => {
  const { law, lesson, broken } = needs;
  if (what === "felled" && damaged(kind) && minded() && !lesson.on) {
    broken(kind);
    return true;
  }
  if (what === "broke" && minded() && !lesson.on) {
    broken(kind === "window" ? "window" : "thing");
    return true;
  }
  if (what === "burst") {
    if (minded()) law.notes(wreckOf(jet.blasts.at(-1)?.kind));
    return true;
  }
  return false;
};
const noises = (needs: Needs, what: Happened[0], kind: string): boolean => {
  const { did } = needs;
  if (what === "dropped") {
    did("load", true);
    return true;
  }
  if (what === "honked" && kind === "too much") {
    did("noise", true);
    return true;
  }
  return false;
};
const crashes = (state: TheftState, needs: Needs, ride: Vehicle, street: Traffic, much: number): void => {
  const body = needs.bodyOf(ride),
    c = Math.cos(state.last.face) * state.last.speed * ram.shove,
    s = Math.sin(state.last.face) * state.last.speed * ram.shove,
    met = street.rides.find(
      (r) =>
        !r.rider &&
        onHis(state.last.z, r.z) &&
        under({ ...me, face: state.last.face }, { ...body, front: body.front + r.front }, 0, r, r.wide / 2 + 0.6),
    );
  if (met) {
    street.shove(met, c, s, ram.stands);
    dents(met, me, much);
    wronged.push({ car: met, by: "crash" });
  }
  const still = met
    ? null
    : standing().find(
        (r) =>
          onHis(state.last.z, r.z) &&
          under({ ...me, face: state.last.face }, { ...body, front: body.front + r.front }, 0, r, r.wide / 2 + 0.6),
      );
  if (still) {
    dents(still, me, much);
    wronged.push({ car: still, by: "crash" });
    jolted(still, uni.uT.value);
  }
};
const hurts = (
  state: TheftState,
  needs: Needs,
  { kind, much }: { kind: string; much: number },
  ride: Vehicle,
  street: Traffic | null | undefined,
): void => {
  const { suffers } = needs;
  if (kind === "shot") {
    suffers(ram.bullet);
    return;
  }
  if (kind === "crash" && (rows[ride].engine || rows[ride].motor) && street) crashes(state, needs, ride, street, much);
  state.sound.crash(Math.min(1, much / 16));
  suffers(wears(build(ride), much), much);
};
export const theftEvents =
  (state: TheftState, needs: Needs) =>
  ({ what, kind, much }: { what: Happened[0]; kind: string; much: number }): void => {
    const { ride } = state.last,
      street = needs.site.street();
    if (what === "took" && takes(state, needs, kind)) return;
    if (damages(needs, what, kind) || noises(needs, what, kind)) return;
    if (what !== "hurt" || !ride) return;
    hurts(state, needs, { kind, much }, ride as Vehicle, street);
  };
