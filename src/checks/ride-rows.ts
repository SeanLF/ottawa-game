import { existsSync, readdirSync, readFileSync } from "node:fs";
import { trafficModels } from "../life/traffic/detailed-car-rules.ts";
import type { Vehicle } from "../life/traffic/vehicle-renderer.ts";

export const RIDES = new URL("../../builder/page/models/rides/", import.meta.url);
export const away = existsSync(new URL("index.json", RIDES)) ? false : "needs the city data";
const isRow = (row: Partial<Vehicle>): row is Vehicle => typeof row.id === "string" && typeof row.front === "number";
export const rideRows = (): Vehicle[] => {
  const all = readdirSync(RIDES)
      .filter((name) => name.endsWith(".json"))
      .map((name): unknown => JSON.parse(readFileSync(new URL(name, RIDES), "utf8")))
      .filter((list): list is Partial<Vehicle>[] => Array.isArray(list))
      .flat()
      .filter(isRow),
    kinds = new Map([...all, ...trafficModels(all)].map((row) => [row.id, row]));
  return [...kinds.values()];
};
