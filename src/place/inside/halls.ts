import { way } from "../../base/core/ways.ts";
import { type Blueprint, blueprint, planOf } from "./blueprint.ts";
import aberdeen from "./halls/aberdeen.json" with { type: "json" };
import airport from "./halls/airport.json" with { type: "json" };
import byward from "./halls/byward.json" with { type: "json" };
import centre from "./halls/centre.json" with { type: "json" };
import chateau from "./halls/chateau.json" with { type: "json" };
import county from "./halls/county.json" with { type: "json" };
import court from "./halls/court.json" with { type: "json" };
import elgin from "./halls/elgin.json" with { type: "json" };
import nature from "./halls/nature.json" with { type: "json" };
import rideau from "./halls/rideau.json" with { type: "json" };
import senate from "./halls/senate.json" with { type: "json" };
import station from "./halls/station.json" with { type: "json" };
import supreme from "./halls/supreme.json" with { type: "json" };
import west from "./halls/west.json" with { type: "json" };
import type { Door, Plan } from "./plan.ts";

export const HALLS: readonly Blueprint[] = [
  senate,
  court,
  supreme,
  county,
  west,
  centre,
  rideau,
  chateau,
  byward,
  elgin,
  station,
  airport,
  aberdeen,
  nature,
].map((h) => blueprint.parse(h));
let doors: Promise<Door[]> | null = null;
export const hallDoors = (): Promise<Door[]> =>
  (doors ??= fetch(way("/indoor"), { cache: "no-cache" })
    .then((r) => (r.ok ? (r.json() as Promise<Plan>) : null))
    .catch((e: unknown) => {
      console.warn("the hall doors did not arrive", String(e));
      return null;
    })
    .then((plan) => [...(plan?.doors ?? []), ...HALLS.flatMap((h) => planOf(h).doors)]));
