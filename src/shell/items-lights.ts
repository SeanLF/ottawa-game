import type * as THREE from "three";
import type { Light } from "../design/item-kind.ts";
import { me, uni } from "../core/core.ts";
import { lamps, type Lit, litAt } from "../furniture/lamps.ts";
import { type Lamped, headlights } from "../traffic/headlights.ts";
import raw from "./items.json" with { type: "json" };
import type { Place } from "./items-layout.ts";

const { field } = raw;
const LOW = 1.2;
export type Shown = Pick<Place, "x" | "y"> & { lights: readonly Light[] };
export const shining = (places: readonly Shown[], x: number, y: number): Lit[] =>
  places.flatMap((place) =>
    place.lights.map((light) => {
      const [out, side, up] = light.at,
        near = up > 0 && up < LOW ? { ...light, strength: light.strength * (LOW / up) ** 2 } : light;
      return litAt(near, [place.x + out, field.height, -place.y - side], Math.hypot(place.x - x, place.y - y));
    }),
  );
export const beaming = (places: readonly Place[]): Lamped[] =>
  places.flatMap(({ x, y, beam }) =>
    beam ? [{ x, y, z: field.height, dx: 0, dy: -1, front: beam.front, lamp: beam.lamp, above: 0 }] : [],
  );
export const galleryLights = (scene: THREE.Scene, places: readonly Place[], shown: () => readonly Shown[]) => {
  const burning = lamps(scene),
    heads = headlights(scene),
    cars = beaming(places);
  return () => {
    const night = uni.uNight.value;
    burning.place(shining(shown(), me.x, me.y));
    burning.glow(night, me.x, me.y);
    heads.step(night, me, null, cars);
  };
};
