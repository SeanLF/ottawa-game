import * as THREE from "three";
import { me } from "../../base/core/runtime-globals.ts";
import { stood as standsOn } from "../../place/street/street-life/parking.ts";
import { steer as wheelTurn } from "../people/motion.ts";
import { rearOf } from "../public-transport/articulation.ts";
import { unlit } from "./bike-geometry.ts";
import type { contacts } from "./contact-shadows.ts";
import type { riders as crowd } from "./cyclists.ts";
import type { fineCars } from "./detailed-cars.ts";
import { lampFault } from "./headlights.ts";
import type { Ground, Parked, Ride } from "./ride.ts";
import { lever } from "./snow-blower.ts";
import { NEAR } from "./traffic-limits.ts";
import type { TrafficState } from "./traffic-state.ts";
import type { vehicleCabins } from "./vehicle-cabins.ts";
import type { vehicleEffects } from "./vehicle-effects.ts";
import type { vehiclePose } from "./vehicle-pose.ts";
import { packed, type Vehicle } from "./vehicle-renderer.ts";
import type { Moment, Turn } from "./vehicle-turn.ts";
import { stateOf } from "./wheel-parts.ts";

const extra = (turn: Turn, riders: Awaited<ReturnType<typeof crowd>>): number => {
  const { ride: r, bike, team, pull } = turn;
  if (team) return team.fell;
  if (bike) return unlit(riders.wind(r), lampFault("bikes", r.own) > 0);
  if (r.gear) return lever(pull < -0.9 || r.v < 0.2, r.gear.lift);
  return (pull < -0.9 || r.v < 0.2 ? 1 : 0) + (r.fleet === "cars" ? lampFault("cars", r.own) * 0.1 : 0);
};

interface Needs {
  riders: Awaited<ReturnType<typeof crowd>>;
  contact: ReturnType<typeof contacts>;
  pose: ReturnType<typeof vehiclePose>;
  effects: ReturnType<typeof vehicleEffects>;
  fine: ReturnType<typeof fineCars>;
  cabins: ReturnType<typeof vehicleCabins>;
  world: Ground;
  parked: Parked[];
  place: THREE.Matrix4;
}

export const vehicleDrawing = (state: TrafficState, needs: Needs) => {
  const { riders, contact, pose, effects, fine, world, parked, place, cabins } = needs,
    { axes, posesBody } = pose;
  const stood = new THREE.Vector3(),
    upright = new THREE.Vector3(),
    axis = new THREE.Vector3();
  const setsInstance = (turn: Turn, yard: NonNullable<Ride["yard"]>, make: Vehicle): void => {
    const { ride: r, team, far } = turn,
      { cars, shapeAt } = yard,
      slot = r.draw,
      shape = r.kind * 2 + (far + me.lift * 0.6 < NEAR ? 0 : 1);
    const shell = shapeAt[shape],
      paint = yard.harm.stain(slot, r.kind, packed(r.paint), r.harm, place);
    effects.sirens(turn, shell, paint);
    cars.setGeometryIdAt(slot, shell).setMatrixAt(slot, place);
    cars.setVisibleAt(slot, true);
    cars.setColorAt(
      slot,
      stateOf(
        paint,
        r.move.roll,
        team ? team.turn : wheelTurn(r.move, make.base ?? (r.front - r.rear) * 0.6),
        extra(turn, riders),
      ) as unknown as THREE.Color,
    );
    cabins.seats(turn, make, slot);
  };
  const drawsVehicle = (turn: Turn, moment: Moment): void => {
    const { ride: r, bike } = turn,
      { yard } = r;
    if (!yard) return;
    const make = yard.list[r.kind];
    posesBody(turn, yard, make, moment);
    effects.lights(turn, make, moment.now);
    setsInstance(turn, yard, make);
    if (bike) riders.show(r, place, state.clock - r.turned < 0.9 ? r.peek * 1.2 : 0, moment.dt);
    else effects.headlights(turn, axes);
  };
  const opens = (): void => {
    contact.begin();
    effects.opens();
    riders.begin();
    cabins.opens();
  };
  const shadesParked = (): void => {
    for (const { yard, kind, draw, joint, x, y, z, face } of parked) {
      if (!yard.cars.visible || !yard.cars.getVisibleAt(draw)) continue;
      contact.put(yard.cars.getMatrixAt(draw, place), yard.list[kind]);
      if (joint !== undefined) {
        const tail = rearOf({ x, y, face }, joint),
          on = standsOn(world.height, { ...tail, z }, tail);
        place.makeBasis(stood.set(...on.left), upright.set(...on.up), axis.set(...on.ahead));
        contact.put(place.setPosition(tail.x, on.z + 0.02, -tail.y), tail);
      }
    }
  };
  const closes = (jam: number, now: number): void => {
    shadesParked();
    cabins.closes();
    contact.end();
    fine.place();
    effects.closes(jam, now);
  };
  return { opens, drawsVehicle, closes };
};
