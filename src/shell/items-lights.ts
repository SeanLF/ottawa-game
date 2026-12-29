import type * as THREE from "three";
import { me, uni } from "../core/core.ts";
import { type GlowLight, lamps, type Lit, litAt } from "../furniture/lamps.ts";
import { type Lamped, headlights } from "../traffic/headlights.ts";
import raw from "./items.json" with { type: "json" };
import type { Place } from "./items-layout.ts";

const { field } = raw;
export type Shown = Pick<Place, "x" | "y"> & { lights: readonly GlowLight[]; turn?: number };
export const shining = (places: readonly Shown[], x: number, y: number): Lit[] =>
  places.flatMap((place) =>
    place.lights.flatMap((light) =>
      litAt(light, [place.x, field.height, -place.y], Math.hypot(place.x - x, place.y - y), place.turn),
    ),
  );
export const beaming = (places: readonly Place[]): Lamped[] =>
  places.flatMap(({ x, y, turn, beam }) =>
    beam
      ? [
          {
            x,
            y,
            z: field.height,
            dx: Math.sin(turn * (Math.PI / 2)),
            dy: -Math.cos(turn * (Math.PI / 2)),
            front: beam.front,
            lamp: beam.lamp,
            above: 0,
          },
        ]
      : [],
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
