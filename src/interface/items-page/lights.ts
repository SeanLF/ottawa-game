import * as THREE from "three";
import { flashOf } from "../../base/contracts/vehicles.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { headlights, type Lamped } from "../../life/traffic/headlights.ts";
import { beacons } from "../../place/nature/sky/beacons.ts";
import { type GlowLight, type Lit, lamps, litAt } from "../../place/street/furniture/lamps.ts";
import { signals } from "../../place/street/street-life/vehicle-lights.ts";
import raw from "./items.json" with { type: "json" };
import type { Place } from "./layout.ts";

const { field } = raw;
export type Shown = Pick<Place, "x" | "y"> & { lights: readonly GlowLight[]; turn?: number };
const shining = (places: readonly Shown[], x: number, y: number): Lit[] =>
  places.flatMap((place) =>
    place.lights.flatMap((light) =>
      litAt(light, [place.x, field.height, -place.y], Math.hypot(place.x - x, place.y - y), place.turn),
    ),
  );
const beaming = (places: readonly Place[]): Lamped[] =>
  places.flatMap(({ x, y, turn, beam }) =>
    beam
      ? [
          {
            x,
            y,
            z: field.height,
            dx: Math.sin(turn * (Math.PI / 2)),
            dy: -Math.cos(turn * (Math.PI / 2)),
            ...beam,
            above: 0,
          },
        ]
      : [],
  );
export const galleryLights = (scene: THREE.Scene, places: readonly Place[], shown: () => readonly Shown[]) => {
  const burning = lamps(scene),
    heads = headlights(scene),
    flashes = beacons(scene),
    bars = signals(scene),
    cars = beaming(places),
    left = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0),
    ahead = new THREE.Vector3(),
    place = new THREE.Matrix4();
  return () => {
    const night = uni.uNight.value;
    burning.place(shining(shown(), me.x, me.y));
    burning.glow(night, me.x, me.y);
    heads.step(night, me, null, () => cars);
    flashes.begin();
    bars.begin();
    for (const car of cars)
      if (car.beacons?.length) {
        left.set(-car.dy, 0, -car.dx);
        ahead.set(car.dx, 0, -car.dy);
        place.makeBasis(left, up, ahead).setPosition(car.x, car.z, -car.y);
        const how = flashOf(car.model ?? "");
        if (how === "bar") bars.siren(place, car.beacons);
        else if (how === "stop") bars.warns(place, car.beacons);
        else flashes.put(place, car.beacons);
      }
    flashes.end();
    bars.end();
  };
};
