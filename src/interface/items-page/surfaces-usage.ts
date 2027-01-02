import kinds from "../../../builder/kinds-table.json" with { type: "json" };
import houses from "../../place/buildings/houses/rows.json" with { type: "json" };
import aberdeen from "../../place/buildings/interiors/halls/aberdeen.json" with { type: "json" };
import airport from "../../place/buildings/interiors/halls/airport.json" with { type: "json" };
import byward from "../../place/buildings/interiors/halls/byward.json" with { type: "json" };
import centre from "../../place/buildings/interiors/halls/centre.json" with { type: "json" };
import chateau from "../../place/buildings/interiors/halls/chateau.json" with { type: "json" };
import county from "../../place/buildings/interiors/halls/county.json" with { type: "json" };
import court from "../../place/buildings/interiors/halls/court.json" with { type: "json" };
import elgin from "../../place/buildings/interiors/halls/elgin.json" with { type: "json" };
import nature from "../../place/buildings/interiors/halls/nature.json" with { type: "json" };
import rideau from "../../place/buildings/interiors/halls/rideau.json" with { type: "json" };
import senate from "../../place/buildings/interiors/halls/senate.json" with { type: "json" };
import station from "../../place/buildings/interiors/halls/station.json" with { type: "json" };
import supreme from "../../place/buildings/interiors/halls/supreme.json" with { type: "json" };
import west from "../../place/buildings/interiors/halls/west.json" with { type: "json" };

interface Face {
  wall?: { made?: string; tone?: string };
  trim?: string;
  frame?: string;
}
interface HouseRow {
  own?: number | string;
  name?: string;
  faces?: Face[];
}
interface RoomRow {
  id?: string;
  name?: string;
  walls?: string;
  floor?: string;
  dress?: string;
}
interface Hall {
  id?: string;
  name?: string;
  rooms?: RoomRow[];
  clad?: Record<string, string>;
}
export interface Usage {
  used: number;
  names: string[];
  what: string;
}
const HOUSES = houses,
  HALLS = [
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
  ],
  KINDS = kinds;
const COAT_MADE: Record<string, string[]> = {
  brick: ["brick"],
  ashlar: ["stone"],
  rubble: ["stone"],
  slate: ["stone"],
  render: ["plaster", "concrete"],
  boards: ["boards"],
  seam: ["metal"],
};
const houseNames = (test: (face: Face, row: HouseRow) => boolean): string[] =>
  HOUSES.flatMap((row) => ((row.faces ?? []).some((face) => test(face, row)) ? [row.name ?? `house ${row.own}`] : []));
const ROLE_TEST: Record<string, (room: RoomRow, hall: Hall) => boolean> = {
  stone: (room, hall) => room.walls === "stone" || Boolean(hall.clad?.stone),
  wood: (room) => room.walls === "wood" || room.floor === "wood",
  trim: (room) => room.walls === "plaster",
  paint: (room) => room.walls === "plaster",
  cloth: (room) => room.walls === "cloth",
  marble: (room, hall) => room.floor === "marble" || Boolean(hall.clad?.marble),
  carpet: (room, hall) => room.floor === "carpet" || Boolean(hall.clad?.carpet),
  vault: (_room, hall) => Boolean(hall.clad?.vault),
  moss: (room) => room.dress === "moss",
  ruby: (room) => room.dress === "ruby",
};
const roomNames = (role: string): string[] => {
  const test = ROLE_TEST[role];
  if (!test) return [];
  return HALLS.flatMap((hall) =>
    (hall.rooms ?? [])
      .filter((room) => test(room, hall))
      .map((room) => `${hall.name ?? hall.id}: ${room.name ?? room.id}`),
  );
};
const itemNames = (): string[] =>
  [
    ...new Set(
      Object.values(KINDS.families ?? {}).flatMap((family) => (family.rows ?? []).map((row) => row.name ?? "")),
    ),
  ].filter(Boolean);
const withCount = (names: string[], what: string): Usage | undefined =>
  names.length ? { used: names.length, names: [...new Set(names)], what } : undefined;
const houseUsage = (key: string): Usage | undefined => {
  const coat = key.slice("nordic ".length);
  if (coat === "paint")
    return withCount(
      houseNames((face) => Boolean(face.trim || face.frame)),
      "houses",
    );
  const made = COAT_MADE[coat];
  if (!made) return undefined;
  return withCount(
    houseNames((face) => Boolean(face.wall?.made && made.includes(face.wall.made))),
    "houses",
  );
};
export const usageOf = (key: string, role?: string): Usage | undefined => {
  if (role) return withCount(roomNames(role), "rooms");
  if (key === "furniture") return withCount(itemNames(), "item kinds");
  if (key === "housewall" || key === "partsolid")
    return withCount(
      HOUSES.map((row) => row.name ?? `house ${row.own}`),
      "houses",
    );
  if (key.startsWith("nordic ")) return houseUsage(key);
  return undefined;
};
export const usageLine = (usage: Usage): string =>
  `Used by ${usage.used} ${usage.what}: ${usage.names.slice(0, 3).join(", ")}${usage.used > 3 ? ", …" : ""}`;
