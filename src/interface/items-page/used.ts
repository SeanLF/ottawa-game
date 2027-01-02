import departments from "../../place/buildings/interiors/departments.json" with { type: "json" };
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
import places from "../../place/buildings/interiors/places.json" with { type: "json" };
import stalls from "../../place/buildings/interiors/stalls.json" with { type: "json" };

export interface PlaceUse {
  place: string;
  count: number;
}
type Hall = {
  name: string;
  things?: { kind: string; count?: number }[];
  stalls?: { goods: string }[];
  plants?: { piece: string }[];
};
type LegendRow = { id: string; with?: [string, number, number, number][] };
const HALLS: readonly Hall[] = [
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
] as Hall[];
const MALL = "Rideau Centre",
  CITY = "Ottawa streets",
  add = (into: Map<string, Map<string, number>>, kind: string, place: string, count: number): void => {
    if (!count) return;
    const row = into.get(kind) ?? new Map<string, number>();
    into.set(kind, row);
    row.set(place, (row.get(place) ?? 0) + count);
  };
const countHalls = (into: Map<string, Map<string, number>>): void => {
  for (const hall of HALLS) {
    for (const thing of hall.things ?? []) add(into, thing.kind, hall.name, thing.count ?? 1);
    for (const stall of hall.stalls ?? []) add(into, stall.goods, hall.name, 1);
    for (const plant of hall.plants ?? []) add(into, plant.piece, hall.name, 1);
  }
};
const countPlan = (
  into: Map<string, Map<string, number>>,
  plan: readonly string[],
  legend: Record<string, LegendRow>,
  share: number,
): void => {
  for (const letter of plan) {
    const entry = legend[letter];
    if (!entry) continue;
    add(into, entry.id, MALL, share);
    for (const [part] of entry.with ?? []) add(into, part, MALL, share);
  }
};
const countDepartments = (into: Map<string, Map<string, number>>): void => {
  const legend = departments.legend as unknown as Record<string, LegendRow>;
  for (const own of Object.values(departments.departments)) {
    const share = own.share ?? 1;
    for (const name of own.wall ?? []) add(into, name, MALL, share);
    for (const grid of (own.plans ?? []) as unknown as string[][][])
      for (const row of grid) countPlan(into, row, legend, share);
  }
};
const countPlaces = (into: Map<string, Map<string, number>>): void => {
  for (const entry of places.kit) add(into, entry.id, MALL, 1);
  for (const kit of Object.values(places.kits) as { goods: string[]; once?: string[] }[])
    for (const good of [...kit.goods, ...(kit.once ?? [])]) add(into, good, MALL, 1);
};
const countStalls = (into: Map<string, Map<string, number>>): void => {
  for (const name of Object.keys(stalls.goods)) add(into, name, MALL, 1);
};
const countFurniture = (
  into: Map<string, Map<string, number>>,
  kinds: readonly { name: string }[] | undefined,
  rows: Record<string, readonly (readonly unknown[])[]> | undefined,
): void => {
  if (!kinds || !rows) return;
  for (const list of Object.values(rows))
    for (const row of list) {
      const kind = kinds[Number(row[0])];
      if (kind) add(into, kind.name, CITY, 1);
    }
};
export const usedIn = (
  kinds?: readonly { name: string }[],
  rows?: Record<string, readonly (readonly unknown[])[]>,
): Map<string, PlaceUse[]> => {
  const counts = new Map<string, Map<string, number>>();
  countHalls(counts);
  countDepartments(counts);
  countPlaces(counts);
  countStalls(counts);
  countFurniture(counts, kinds, rows);
  const out = new Map<string, PlaceUse[]>();
  for (const [kind, byPlace] of counts)
    out.set(
      kind,
      [...byPlace]
        .map(([place, count]) => ({ place, count }))
        .sort((a, b) => b.count - a.count || a.place.localeCompare(b.place)),
    );
  return out;
};
export const usedText = (uses: readonly PlaceUse[] | undefined): string =>
  uses?.length ? `Used in: ${uses.map(({ place, count }) => `${place} ${count}`).join(", ")}` : "Used in: nowhere";
export const allPlaces = (used: ReadonlyMap<string, readonly PlaceUse[]>): string[] =>
  [...new Set([...used.values()].flatMap((uses) => uses.map(({ place }) => place)))].sort();
export const unusedKinds = (names: readonly string[], used: ReadonlyMap<string, readonly PlaceUse[]>): string[] =>
  [...new Set(names)].filter((name) => !used.get(name)?.length).sort();
