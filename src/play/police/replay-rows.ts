import { input } from "../../base/core/controls.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { see } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { textOf } from "../../base/replay/digest.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";
import { heard } from "../../life/traffic/replay-page.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import { taken, worn } from "../player/current-vehicle.ts";
import { leaving } from "../player/dismount-request.ts";
import { beacons } from "./replay-page.ts";
import type { Stage } from "./replay-stage.ts";

const FIELDS = ["player", "ride", "vehicles", "people", "wanted", "board", "sounds", "events", "reports"] as const;

export const fieldOf = (k: number): string => FIELDS[k];
export const rowOf = ({ takes, town, folk, wants, body, log }: Stage): string[] => {
  const { law } = takes,
    mount = (m: typeof taken.now) =>
      m && [m.ride, m.model, m.paint, m.joint, m.flat, m.bare, m.harm !== undefined, m.team !== undefined];
  return [
    textOf([me.x, me.y, me.look, me.lift, body, world.get().ride]),
    textOf([mount(taken.now), mount(taken.near), worn.now, worn.flat, leaving.brake, leaving.then !== null]),
    textOf([
      town.t.rides.map((r) => [r.model, r.own, r.x, r.y, r.z, r.dx, r.dy, r.v, r.rider, r.team?.sits.length, r.halt]),
      town.t.parked.map((p) => [p.model, p.paint, p.x, p.y, p.z, p.face]),
      wants.machines.map((m) => [m.x, m.y, typeof m.his === "function" ? m.his() : m.his]),
    ]),
    textOf([
      folk.people.map((p) => [p.name, p.habit, p.x, p.y, p.z, p.face, p.told]),
      folk.herd.map((b) => [b.kind, b.x, b.y, b.face, b.bolts, b.home]),
      law.riders().length,
    ]),
    textOf([law.leaves(), law.held(), law.sees(), law.tried(), law.horse(), law.board()]),
    textOf([see("game"), see("notice"), input.layers, beacons.ring, beacons.now]),
    textOf(heard.splice(0)),
    textOf(log.splice(0)),
    textOf([
      offered.prize,
      offered.fare !== null,
      jet.now?.kind,
      jet.flames.map((f) => [f.x, f.y, f.z, f.size, f.left]),
      takes.cars,
      takes.body(taken.now?.ride ?? null),
      takes.hunt,
      takes.force,
      takes.duel,
      takes.river,
    ]),
  ];
};
