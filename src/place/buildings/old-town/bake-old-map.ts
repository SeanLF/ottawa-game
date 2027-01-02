import { readFileSync, writeFileSync } from "node:fs";

interface Place {
  lat: number;
  lon: number;
}
interface Element {
  tags: Record<string, string | undefined>;
  geometry?: Place[] | null;
}
type Shaped = Element & { geometry: Place[] };
const YEAR = 1893,
  yearOf = (d: string | undefined, none: number): number => (d ? Number(String(d).slice(0, 4)) : none),
  at = ({ lon, lat }: Place): [number, number] => [Math.round(lon * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5];
const { elements }: { elements: Element[] } = JSON.parse(readFileSync(process.argv[2], "utf8")),
  alive = elements.filter(
    (e: Element): e is Shaped =>
      Boolean(e.geometry) && yearOf(e.tags.start_date, 0) <= YEAR && yearOf(e.tags.end_date, 9999) >= YEAR,
  );
const line = (list: Shaped[]) =>
  list.map(({ tags: { name, highway }, geometry }: Shaped) => ({
    type: "Feature",
    properties: { ...(name && { name }), ...(highway === "primary" && { main: 1 }) },
    geometry: { type: "LineString", coordinates: geometry.map(at) },
  }));
const area = (list: Shaped[]) =>
  list.map(({ tags: { name }, geometry }: Shaped) => ({
    type: "Feature",
    properties: name ? { name } : {},
    geometry: { type: "Polygon", coordinates: [geometry.map(at)] },
  }));
const all = (features: unknown[]) => ({ type: "FeatureCollection", features }),
  closed = ({ geometry: g }: Shaped) =>
    g.length > 3 && g[0].lat === g[g.length - 1].lat && g[0].lon === g[g.length - 1].lon;
const made = {
  street: all(line(alive.filter((e) => e.tags.highway))),
  rail: all(line(alive.filter((e) => e.tags.railway))),
  house: all(area(alive.filter((e) => e.tags.building && closed(e)))),
  water: all(area(alive.filter((e) => e.tags.natural === "water" && e.tags.start_date && closed(e)))),
};
writeFileSync(new URL("./bake-old-map.json", import.meta.url), JSON.stringify(made));
console.log(Object.fromEntries(Object.entries(made).map(([k, { features }]) => [k, features.length])));
