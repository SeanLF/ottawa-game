import * as THREE from "three";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { footed } from "../../place/buildings/old-town/horse-vehicle-rules.ts";
import { stood as standsOn } from "../../place/street/street-life/parking.ts";
import { pitch, sway, travel, steer as wheelTurn } from "../people/motion.ts";
import { rearOf } from "../public-transport/articulation.ts";
import { unlit } from "./bike-geometry.ts";
import type { contacts } from "./contact-shadows.ts";
import type { riders as crowd } from "./cyclists.ts";
import type { fineCars } from "./detailed-cars.ts";
import { lampFault } from "./headlights.ts";
import { spot } from "./lane-paths.ts";
import { type Ground, heightOf, type Parked, type Ride, type Spot } from "./ride.ts";
import { lever } from "./snow-blower.ts";
import { NEAR, ONE } from "./traffic-limits.ts";
import type { TrafficState } from "./traffic-state.ts";
import type { Axes, vehicleEffects } from "./vehicle-effects.ts";
import { poseOf } from "./vehicle-motion.ts";
import { packed, type Vehicle } from "./vehicle-renderer.ts";
import type { Moment, Turn } from "./vehicle-turn.ts";
import { stateOf } from "./wheel-parts.ts";

const FALLS = 1.5;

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
  effects: ReturnType<typeof vehicleEffects>;
  fine: ReturnType<typeof fineCars>;
  world: Ground;
  parked: Parked[];
  place: THREE.Matrix4;
  ray: THREE.Matrix4;
  at: Spot;
}

export const vehicleDrawing = (state: TrafficState, needs: Needs) => {
  const { riders, contact, effects, fine, world, parked, place, ray, at } = needs;
  const axes: Axes = { ahead: new THREE.Vector3(), up: new THREE.Vector3(), left: new THREE.Vector3() },
    stood = new THREE.Vector3(),
    upright = new THREE.Vector3(),
    axis = new THREE.Vector3();
  const height = (x: number, y: number, up: boolean) => heightOf(world, x, y, up);
  const facesAlong = ({ ride: r, lx, ly, za, zb }: Turn): void => {
    const { ahead, up, left } = axes,
      l = Math.hypot(lx, ly) || 1;
    ahead.set(lx, zb - za, -ly).normalize();
    left.set(-ly / l, 0, -lx / l);
    up.crossVectors(ahead, left).normalize();
    if (up.y < 0) up.negate();
    left.crossVectors(up, ahead);
    place.makeBasis(left, up, ahead).setPosition(r.x, r.z + 0.02, -r.y);
  };
  const leans = ({ ride: r, bike, nerve }: Turn, now: number): void => {
    if (bike && nerve?.does === "starts")
      place.multiply(
        ray.makeRotationZ(Math.sin((now - nerve.since) * 21) * 0.13 * Math.max(0, 1 - (now - nerve.since) * 1.8)),
      );
    if (bike) riders.tip(r, place);
    else if (r.sunk) place.compose(r.sunk.at, r.sunk.turn, ONE);
    else place.multiply(ray.makeRotationZ(-sway(r.move, r.v))).multiply(ray.makeRotationX(-pitch(r.move)));
  };
  const drivesTeam = (turn: Turn, yard: NonNullable<Ride["yard"]>, face: number, dt: number): void => {
    const { ride: r, team, drawn, path: p, b } = turn;
    if (team && drawn && state.stable) {
      r.kind = footed(r.kind, uni.uSeason.value.x);
      r.model = yard.list[r.kind].id;
      if (team.gone) {
        team.fell = Math.min(1, team.fell + dt * FALLS);
        if (drawn.tips)
          place
            .multiply(ray.makeTranslation(0, drawn.axle ?? 0, 0))
            .multiply(ray.makeRotationX(drawn.tips * team.fell * team.fell))
            .multiply(ray.makeTranslation(0, -(drawn.axle ?? 0), 0));
      }
      const ox = b.x,
        oy = b.y,
        h = spot(p, r.s + drawn.horse, 1, at);
      state.stable.drives.show(
        team,
        drawn,
        place,
        r.v,
        face,
        h.x - h.dy * r.off - ox,
        h.y + h.dx * r.off - oy,
        height(h.x, h.y, h.up) ?? r.z,
        dt,
      );
    }
  };
  const posesBody = (turn: Turn, yard: NonNullable<Ride["yard"]>, make: Vehicle, { dt, now }: Moment): void => {
    const { ride: r, bike, pull } = turn,
      face = Math.atan2(r.dy, r.dx) + (bike ? Math.atan2(r.slide, Math.max(1.2, r.v)) : 0);
    r.move = travel(r.move, face, r.v * (r.turn ? poseOf(r.turn).way : 1), pull, dt);
    if (bike) riders.step(r, pull, dt);
    facesAlong(turn);
    if (!r.sunk && yard.cars.visible) contact.put(place, make);
    leans(turn, now);
    drivesTeam(turn, yard, face, dt);
  };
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
    effects.seats(turn, make, slot);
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
    effects.opensCabins();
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
    effects.leavesCabins();
    contact.end();
    fine.place();
    effects.closes(jam, now);
  };
  return { opens, drawsVehicle, closes };
};
