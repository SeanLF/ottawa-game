// @ts-nocheck
/** Makes map.json, the town of 1893 as his map draws it, from OpenHistoricalMap (CC0): every street, railway, water and house that stood in that year. Run it in web: node src/old/map.ts <ohm.json>, an answer of Overpass with `out tags geom`. */
import { readFileSync, writeFileSync } from "node:fs";

const YEAR = 1893,
  yearOf = (d, none) => (d ? Number(String(d).slice(0, 4)) : none),
  at = ({ lon, lat }) => [Math.round(lon * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5];
const { elements } = JSON.parse(readFileSync(process.argv[2], "utf8")),
  alive = elements.filter(
    ({ tags, geometry }) => geometry && yearOf(tags.start_date, 0) <= YEAR && yearOf(tags.end_date, 9999) >= YEAR,
  );
const line = (list) =>
  list.map(({ tags: { name, highway }, geometry }) => ({
    type: "Feature",
    properties: { ...(name && { name }), ...(highway === "primary" && { main: 1 }) },
    geometry: { type: "LineString", coordinates: geometry.map(at) },
  }));
const area = (list) =>
  list.map(({ tags: { name }, geometry }) => ({
    type: "Feature",
    properties: name ? { name } : {},
    geometry: { type: "Polygon", coordinates: [geometry.map(at)] },
  }));
const all = (features) => ({ type: "FeatureCollection", features }),
  closed = ({ geometry: g }) => g.length > 3 && g[0].lat === g.at(-1).lat && g[0].lon === g.at(-1).lon;
const made = {
  street: all(line(alive.filter((e) => e.tags.highway))),
  rail: all(line(alive.filter((e) => e.tags.railway))),
  house: all(area(alive.filter((e) => e.tags.building && closed(e)))),
  water: all(area(alive.filter((e) => e.tags.natural === "water" && e.tags.start_date && closed(e)))),
};
writeFileSync(new URL("./map.json", import.meta.url), JSON.stringify(made));
console.log(Object.fromEntries(Object.entries(made).map(([k, { features }]) => [k, features.length])));
