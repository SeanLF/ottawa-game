import * as THREE from "three";
import { uni } from "../../base/core/runtime-globals.ts";
import { footed } from "../../place/buildings/old-town/horse-vehicle-rules.ts";
import { pitch, sway, travel } from "../people/motion.ts";
import type { contacts } from "./contact-shadows.ts";
import type { riders as crowd } from "./cyclists.ts";
import { spot } from "./lane-paths.ts";
import { type Ground, heightOf, type Ride, type Spot } from "./ride.ts";
import { ONE } from "./traffic-limits.ts";
import type { TrafficState } from "./traffic-state.ts";
import type { Axes } from "./vehicle-effects.ts";
import { poseOf } from "./vehicle-motion.ts";
import type { Vehicle } from "./vehicle-renderer.ts";
import type { Moment, Turn } from "./vehicle-turn.ts";

const FALLS = 1.5;

interface Needs {
  riders: Awaited<ReturnType<typeof crowd>>;
  contact: ReturnType<typeof contacts>;
  world: Ground;
  place: THREE.Matrix4;
  ray: THREE.Matrix4;
  at: Spot;
}

export const vehiclePose = (state: TrafficState, needs: Needs) => {
  const { riders, contact, world, place, ray, at } = needs;
  const axes: Axes = { ahead: new THREE.Vector3(), up: new THREE.Vector3(), left: new THREE.Vector3() };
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
  return { axes, posesBody };
};
