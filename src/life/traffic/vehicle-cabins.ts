import * as THREE from "three";
import { headbeams } from "../../base/drawing/shader-nodes/headlight-beams.ts";
import { CUT } from "../people/aboard.ts";
import { type Passengers, passengers } from "../people/passengers.ts";
import { seatsFor } from "../people/riding.ts";
import type { fineCars } from "./detailed-cars.ts";
import type { Vehicle } from "./vehicle-renderer.ts";
import type { Turn } from "./vehicle-turn.ts";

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
  fine: ReturnType<typeof fineCars>;
  place: THREE.Matrix4;
}

export const vehicleCabins = (needs: Needs) => {
  const { cabins, fine, place } = needs,
    { inside } = cabins,
    seatPlace = new THREE.Matrix4(),
    seatLocal = new THREE.Matrix4();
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
  const opens = (): void => {
    inside.folk?.begin();
  };
  const closes = (): void => {
    inside.folk?.end();
  };
  return { seats, opens, closes };
};
