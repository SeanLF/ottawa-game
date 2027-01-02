import * as THREE from "three";
import { flashOf } from "../../base/contracts/vehicles.ts";
import { happen } from "../../base/core/game-events.ts";
import { uni } from "../../base/core/runtime-globals.ts";
import { now as skyNow } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import { headbeams } from "../../base/drawing/shader-nodes/headlight-beams.ts";
import type { beacons } from "../../place/nature/sky/beacons.ts";
import { admired } from "../../place/street/street-life/onlookers.ts";
import { lampsOf } from "../../place/street/street-life/rescue.ts";
import type { signals } from "../../place/street/street-life/vehicle-lights.ts";
import { workLights, works } from "../../place/street/street-life/works.ts";
import { CUT } from "../people/aboard.ts";
import { type Passengers, passengers } from "../people/passengers.ts";
import { seatsFor } from "../people/riding.ts";
import type { decoratedGlow } from "./decorated-lights.ts";
import type { fineCars } from "./detailed-cars.ts";
import { lampColour, lampOfModel } from "./headlights.ts";
import { tremble } from "./snow-blower.ts";
import type { spray } from "./snow-spray.ts";
import rules from "./traffic.json" with { type: "json" };
import type { TrafficState } from "./traffic-state.ts";
import type { Vehicle, Yard } from "./vehicle-renderer.ts";
import type { Turn } from "./vehicle-turn.ts";

const BLINKS = 0.9,
  JAM = 5;

export interface Axes {
  ahead: THREE.Vector3;
  up: THREE.Vector3;
  left: THREE.Vector3;
}

export const startCabins = (scene: THREE.Scene, most: number) => {
  const inside: { folk: Passengers | null } = { folk: null };
  passengers(scene, true)
    .then((made) => {
      inside.folk = made;
    })
    .catch((e: unknown) => {
      console.warn("no car passengers", String(e));
    });
  return { inside, beam: headbeams(scene, most) };
};

interface Needs {
  cabins: ReturnType<typeof startCabins>;
  warns: ReturnType<typeof signals>;
  flashes: ReturnType<typeof beacons>;
  glows: ReturnType<typeof decoratedGlow>;
  throws: ReturnType<typeof spray>;
  fine: ReturnType<typeof fineCars>;
  street: Yard;
  place: THREE.Matrix4;
  ray: THREE.Matrix4;
}

export const vehicleEffects = (state: TrafficState, needs: Needs) => {
  const { cabins, warns, flashes, glows, throws, fine, street, place, ray } = needs;
  const { inside, beam } = cabins,
    beamTint = new THREE.Color(),
    lean = new THREE.Euler(),
    seatPlace = new THREE.Matrix4(),
    seatLocal = new THREE.Matrix4();
  let jammed = -99,
    beams = 0;
  const throwsSnow = ({ ride: r, far }: Turn, make: Vehicle): void => {
    if (r.gear && far < 130) {
      const load = Math.min(1, r.v / rules.ploughs.pace);
      place.multiply(ray.makeRotationFromEuler(lean.set(...tremble(uni.uT.value + r.draw, load))));
      throws.put(place, make.id, { flow: r.gear.flow, load, floor: r.z, vx: r.dx * r.v, vy: r.dy * r.v });
    }
  };
  const shines = ({ ride: r, far }: Turn, lamps: Vehicle["lamps"]): void => {
    if (lamps && far < 260 && !r.sunk) flashes.put(place, lamps);
    if (r.model === "decorated" && far < 260 && !r.sunk) {
      glows.put(place);
      admired.seen(r.x, r.y);
    }
    const workLamps =
      !r.left && far < works.flash.reach
        ? workLights(r.model, state.clock, r.collection?.until !== undefined)
        : undefined;
    if (workLamps) flashes.put(place, workLamps);
  };
  const signalsOthers = (turn: Turn, make: Vehicle, now: number): void => {
    const { ride: r, bike, team, far, nerve } = turn;
    if (!bike && !team && !r.sunk && far < 160) {
      if (nerve?.does === "stands" || (r.halt && r.halt.as !== "patrol" && r.halt.as !== "called"))
        warns.hazard(place, r, (r.own * 0.6180339887) % 1);
      if (r.blinks !== undefined && now - r.blinks < BLINKS) warns.flash(place, r, now - r.blinks);
      if (r.open) warns.door(place, r.open, r.paint, { wide: make.wide, tall: r.tall });
    }
  };
  const lights = (turn: Turn, make: Vehicle, now: number): void => {
    const { ride: r } = turn,
      lamps = flashOf(r.model) ? undefined : r.yard?.list[r.kind].lamps;
    r.braking = turn.pull < -0.9 || r.v < 0.2;
    throwsSnow(turn, make);
    shines(turn, lamps);
    signalsOthers(turn, make, now);
  };
  const sirens = ({ ride: r, bike, team, far }: Turn, shell: number, paint: number): void => {
    if (!bike && !team && !r.sunk && far < 160 && (r.halt?.as === "patrol" || (r.wails ?? 0) > state.clock || r.call))
      warns.siren(place, (r.yard === street ? fine.beacons(shell, paint) : undefined) ?? lampsOf(r.model));
  };
  const seats = ({ ride: r, bike, team, far }: Turn, make: Vehicle, slot: number): void => {
    const { folk } = inside;
    if (folk && !bike && !team && !r.sunk && far < CUT && fine.smooth(r.kind)) {
      const taken = seatsFor(make.id, r.own);
      if (taken.length) {
        for (const s of taken) {
          seatLocal.makeRotationY(s.yaw).setPosition(s.x, s.y, s.z);
          folk.put(seatPlace.multiplyMatrices(place, seatLocal), s.pose, s.seed, false, s.feet);
        }
        fine.clear(slot);
      }
    }
  };
  const headlights = ({ ride: r, team, far, lx, ly, za, zb }: Turn, { ahead, up, left }: Axes): void => {
    if (!team && skyNow.night.value > 0.05 && far < 200) {
      const l = Math.hypot(lx, ly) || 1;
      ray
        .makeBasis(left.multiplyScalar(5.5), up, ahead.multiplyScalar(17))
        .setPosition(
          r.x + r.dx * (r.front + 8.4),
          r.z + ((zb - za) / l) * (r.front + 8.4) + 0.12,
          -(r.y + r.dy * (r.front + 8.4)),
        );
      beam.setMatrixAt(beams, ray);
      beam.setColorAt(
        beams,
        beamTint.set(lampColour({ model: r.model, lamp: lampOfModel(r.model) ?? r.fleet, own: r.own })),
      );
      beams += 1;
    }
  };
  const opens = (): void => {
    flashes.begin();
    glows.begin();
    throws.begin();
    beams = 0;
  };
  const opensCabins = (): void => {
    inside.folk?.begin();
  };
  const closes = (jam: number, now: number): void => {
    flashes.end();
    warns.end();
    if (jam >= JAM && now - jammed > 20) {
      jammed = now;
      happen("jammed", undefined, jam);
    }
    throws.end();
    beam.count = beams;
    beam.visible = beams > 0;
    if (beams) {
      beam.instanceMatrix.needsUpdate = true;
      if (beam.instanceColor) beam.instanceColor.needsUpdate = true;
    }
  };
  const leavesCabins = (): void => {
    inside.folk?.end();
  };
  return { opens, opensCabins, lights, sirens, seats, headlights, leavesCabins, closes };
};
