import * as THREE from "three";
import { past } from "../../base/core/old-city-check.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { emptied } from "../../interface/carried-loads/truck-bed.ts";
import { HELD, housed, stood as standsOn } from "../../place/street/street-life/parking.ts";
import { jet } from "../aircraft/parked-aircraft.ts";
import { parkedSpan, type Standing, standsIn } from "../damage/parked-damage.ts";
import { alongOf, type Round } from "../people/personal-space.ts";
import { bendy, jointInk, rearOf } from "../public-transport/articulation.ts";
import type { Ground, Parked, Post, Ride } from "./ride.ts";
import { lever } from "./snow-blower.ts";
import { REACH } from "./traffic-limits.ts";
import type { TrafficState } from "./traffic-state.ts";
import { drive, packed, type Vehicle, type Yard } from "./vehicle-renderer.ts";
import { stateOf } from "./wheel-parts.ts";

const LEANS = 0.1,
  STEERED = 0.35,
  LIES = 1.36,
  DARK = 2,
  NOWHERE: readonly Post[] = [],
  RAMP_PAINT = "#e8e9e4";
const isMotor = (v: Vehicle): boolean => !v.id.startsWith("bike-"),
  HANDLE = 0.45;
const roundsOf = (x: number, y: number, face: number, v: Vehicle): Post[] =>
  isMotor(v) ? rowOf(x, y, face, v) : [{ x, y, r: HANDLE }];
export const rowOf = (x: number, y: number, face: number, v: { front: number; rear: number; wide: number }): Post[] => {
  const r = v.wide / 2,
    out: Post[] = [];
  for (
    let d = v.rear + r;
    d <= v.front - r + 0.01;
    d += (v.front - v.rear - 2 * r) / Math.max(1, Math.ceil((v.front - v.rear - 2 * r) / r))
  )
    out.push({ x: x + Math.cos(face) * d, y: y + Math.sin(face) * d, r });
  return out;
};
export const parkedRounds = ({ x, y, face, joint, yard, kind }: Parked): Post[] => {
  const base = roundsOf(x, y, face, yard.list[kind]);

  if (joint === undefined) return base;
  const tail = rearOf({ x, y, face }, joint);

  return [...base, ...rowOf(tail.x, tail.y, tail.face, tail)];
};

interface Needs {
  world: Ground;
  place: THREE.Matrix4;
  ray: THREE.Matrix4;
  stood: THREE.Vector3;
  upright: THREE.Vector3;
  axis: THREE.Vector3;
  parked: Parked[];
  state: TrafficState;
  rides: Ride[];
  street: Yard;
}
export const parkedVehicles = ({ world, place, ray, stood, upright, axis, parked, state, rides, street }: Needs) => {
  const ramped = new Map<string, Parked>();
  const stand = (): void => standsIn("street", stands());
  const lays = (one: Parked): boolean => {
    const { kind, draw, yard } = one,
      deck = world.deck(one.x, one.y),
      bridge = deck !== null && Math.abs(deck - one.z) < 1,
      on = standsOn(bridge ? world.deck : world.height, one, yard.list[kind]),
      motor = isMotor(yard.list[kind]);
    place
      .makeBasis(stood.set(...on.left), upright.set(...on.up), axis.set(...on.ahead))
      .setPosition(one.x, on.z + (one.lies ? 0.16 : 0.02), -one.y);
    if (one.lies || !motor) place.multiply(ray.makeRotationZ(one.lies ? LIES : LEANS));
    yard.cars.setMatrixAt(draw, place);
    if (one.car && one.joint === undefined) one.car.span = parkedSpan(one.car, place);
    return motor;
  };
  const sets = (one: Parked): void => {
    const { kind, draw, yard } = one,
      motor = lays(one);
    if (one.model === bendy.id) {
      one.joint ??= 0;
    }
    yard.cars.setColorAt(
      draw,
      stateOf(
        yard.harm.stain(draw, kind, packed(new THREE.Color(one.paint)), one.harm, place),
        0,
        motor ? (one.bare ? emptied(one.model) : 0) : STEERED,
        one.joint !== undefined
          ? jointInk(one.joint, false, true)
          : !motor
            ? drive(0.5, 0.1)
            : yard === state.depot
              ? lever(false, 0.5) + DARK
              : -1,
      ) as unknown as THREE.Color,
    );
    if (motor) {
      const { front, rear, wide, tall } = yard.list[kind],
        { model, x, y, z, face, harm } = one;
      one.car = {
        model,
        bare: one.bare,
        x,
        y,
        z,
        face,
        harm,
        kind,
        draw,
        front,
        rear,
        wide,
        tall,
        dx: Math.cos(face),
        dy: Math.sin(face),
        paint: packed(new THREE.Color(one.paint)),
        span: one.joint === undefined ? parkedSpan({ kind, yard }, place) : undefined,
        yard,
      };
    }
    if (one.car && one.joint !== undefined) one.tail = { ...one.car, ...rearOf(one, one.joint) };
    parked.push(one);
    stand();
  };
  const posts = (x: number, y: number): readonly Post[] => {
    let out: Post[] | null = null;
    for (const p of parked)
      if (Math.hypot(p.x - x, p.y - y) < 9 + (p.joint === undefined ? 0 : bendy.long / 2))
        (out ??= []).push(
          ...parkedRounds(p).map((c) => ({
            ...c,
            what: isMotor(p.yard.list[p.kind]) ? (past() ? "parked cart" : "parked car") : "parked bike",
          })),
        );
    for (const r of rides) {
      if (r.fleet === "bikes" || r.rider || Math.abs(r.x - x) > 9 || Math.abs(r.y - y) > 9) continue;
      alongOf(r, (out ??= []) as Round[]);
    }
    return out ?? NOWHERE;
  };
  const stands = (): Standing[] => parked.flatMap((p) => (p.tail && p.car ? [p.car, p.tail] : (p.car ?? [])));
  const park = (at: Omit<Parked, "kind" | "draw" | "yard">, his = false): Parked | null => {
    const home = housed([street, state.depot, state.stable?.yard], at.model),
      draw = home && (his || home.yard.slots.length > HELD) ? home.yard.slots.pop() : undefined;
    if (!home || draw === undefined) return null;
    const one: Parked = { ...at, kind: home.kind, draw, yard: home.yard };
    sets(one);
    return one;
  };
  const apronParks = (): void => {
    if (past()) {
      for (const p of ramped.values()) unpark(p);
      ramped.clear();
      return;
    }
    for (const { model, x, y, face } of jet.spots) {
      const key = `${x},${y}`;
      if (ramped.has(key) || Math.hypot(x - me.x, y - me.y) > REACH) continue;
      const z = world.height(x, y);
      if (z === null) continue;
      const one = park({ model, x, y, z, paint: RAMP_PAINT, face, driver: 0 });
      if (one) ramped.set(key, one);
    }
  };
  const lifts = (
    one: Parked,
  ): {
    at: (m: THREE.Matrix4) => void;
    down: (to: { x: number; y: number; z: number; face: number }) => void;
  } | null => {
    const k = parked.indexOf(one),
      { yard, draw, kind } = one;
    if (k < 0) return null;
    if (one === state.tractor) {
      state.tractorTaken = true;
      state.tractor = null;
    }
    parked.splice(k, 1);
    stand();
    yard.cars.setGeometryIdAt(draw, yard.shapeAt[kind * 2]).setVisibleAt(draw, true);
    return {
      at: (m) => {
        yard.cars.setMatrixAt(draw, m);
      },
      down: (to) => {
        sets(Object.assign(one, to, { harm: one.car?.harm ?? one.harm }));
      },
    };
  };
  const unpark = (one: Parked): void => {
    const k = parked.indexOf(one);
    if (k < 0) return;
    if (one === state.tractor) {
      state.tractorTaken = true;
      state.tractor = null;
    }
    parked.splice(k, 1);
    const { yard, draw } = one;
    yard.harm.clean(draw);
    yard.cars.setVisibleAt(draw, false);
    yard.slots.push(draw);
    stand();
  };
  return { lays, sets, posts, stand, stands, park, apronParks, lifts, unpark };
};
