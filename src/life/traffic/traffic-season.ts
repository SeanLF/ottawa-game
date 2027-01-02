import type * as THREE from "three";
import type { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { cityOf } from "../../base/city-styles/city.ts";
import { past } from "../../base/core/old-city-check.ts";
import { json, me } from "../../base/core/runtime-globals.ts";
import { world as settings } from "../../base/core/world-settings.ts";
import { teams } from "../../place/buildings/old-town/horse-teams.ts";
import { day } from "../../place/street/daily-schedule/index.ts";
import { HELD } from "../../place/street/street-life/parking.ts";
import { collectionHour, workModel } from "../../place/street/street-life/works.ts";
import { crowdDay, shutToday } from "../events/crowd-days/crowd-areas.ts";
import type { Parked, Ride, Way } from "./ride.ts";
import { closed } from "./route-planning.ts";
import rules from "./traffic.json" with { type: "json" };
import type { TrafficState } from "./traffic-state.ts";
import { garage, type Vehicle } from "./vehicle-renderer.ts";

export const startSeason = () => ({ eager: 160, fresh: 160, dream: me.dream, era: past() });
export type Season = ReturnType<typeof startSeason>;

const turnDream = (season: Season): void => {
  if (season.dream !== me.dream) {
    season.dream = me.dream;
    season.eager = season.fresh = 160;
  }
};
interface Needs {
  scene: THREE.Scene;
  loader: GLTFLoader;
  ways: Way[];
  rides: Ride[];
  parked: Parked[];
  season: Season;
  gone: (k: number) => void;
  emptyMarket: () => void;
  unpark: (one: Parked) => void;
}

export const trafficSeason = (state: TrafficState, needs: Needs) => {
  const { scene, loader, ways, rides, parked, season, gone, emptyMarket, unpark } = needs;
  let asked = false,
    harnessed = false;
  const turnEra = (): void => {
    if (season.era !== past()) {
      season.era = past();
      season.eager = 160;
      for (let k = rides.length - 1; k >= 0; k -= 1) if (rides[k].fleet === "bikes") gone(k);
      emptyMarket();
    }
  };
  const shutsStreets = (): void => {
    for (let k = rides.length - 1; k >= 0; k -= 1) if (closed(ways[rides[k].way])) gone(k);
    for (const p of parked.slice()) if (p !== state.tractor && shutToday(p.x, p.y)) unpark(p);
  };
  const turnFeast = (): void => {
    if (state.feast !== crowdDay()) {
      state.feast = !state.feast;
      season.eager = 160;
      if (state.feast) shutsStreets();
    }
  };
  const turnSeason = (): void => {
    turnDream(season);
    turnEra();
    turnFeast();
  };
  const fetchPloughs = (wanted: number): void => {
    if ((wanted || state.wished) && !asked) {
      asked = true;
      json<Vehicle[]>("/models/rides/machines-4.json")
        .then((l) => garage(scene, loader, l, rules.ploughs.gangs * 6 + HELD, true))
        .then((y) => {
          state.depot = y;
        })
        .catch((e) => {
          console.warn("no ploughs", String(e));
        });
    }
  };
  const fetchHorses = (): void => {
    if (season.era && !harnessed) {
      harnessed = true;
      Promise.all([
        json<Vehicle[]>("/models/rides/drawn-1.json").then((l) =>
          garage(scene, loader, l, rules.carts.most + 4 + HELD, false),
        ),
        teams(scene),
      ])
        .then(([yard, drives]) => {
          state.stable = { yard, drives };
          season.eager = 160;
        })
        .catch((e) => {
          harnessed = false;
          console.warn("no horses in the street", String(e));
        });
    }
    if (state.stable) state.stable.yard.cars.visible = season.era;
  };
  const dismissParkedWorks = (): void => {
    state.tractor = null;
    for (const p of parked.slice()) if (workModel(p.model)) unpark(p);
  };
  const dismissWorks = () => {
    const { works: serves } = cityOf(settings.get().style),
      d = day(),
      shift = serves && collectionHour(d.weekday, settings.get().hour);
    if (!serves) dismissParkedWorks();
    for (let k = rides.length - 1; k >= 0; k -= 1) {
      const { model } = rides[k];
      if (workModel(model) && (!serves || (model === "garbage-truck" && !shift))) gone(k);
    }
    return { serves, shift };
  };
  return { turnSeason, fetchPloughs, fetchHorses, dismissWorks };
};
