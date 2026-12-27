import { type Blueprint, blueprint } from "./blueprint.ts";
import byward from "./halls/byward.json" with { type: "json" };
import chateau from "./halls/chateau.json" with { type: "json" };
import centre from "./halls/centre.json" with { type: "json" };
import county from "./halls/county.json" with { type: "json" };
import court from "./halls/court.json" with { type: "json" };
import elgin from "./halls/elgin.json" with { type: "json" };
import rideau from "./halls/rideau.json" with { type: "json" };
import station from "./halls/station.json" with { type: "json" };
import airport from "./halls/airport.json" with { type: "json" };
import aberdeen from "./halls/aberdeen.json" with { type: "json" };
import nature from "./halls/nature.json" with { type: "json" };
import supreme from "./halls/supreme.json" with { type: "json" };
import senate from "./halls/senate.json" with { type: "json" };
import west from "./halls/west.json" with { type: "json" };

/** Every house in the city, besides the Rideau Centre, that he can walk into. */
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
