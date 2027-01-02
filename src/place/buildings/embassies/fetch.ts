import { readFile, writeFile } from "node:fs/promises";
import { z } from "zod";
import { bent } from "../../../base/core/geo-projection.ts";
import { ownerAt, partsOf, type Row } from "../../../interface/app/building-footprint.ts";
import type { Embassy } from "./rules.ts";

const base = new URL(".//", import.meta.url),
  backend = process.env.BACK ?? "http://127.0.0.1:8318";
const point = z.object({ lat: z.number(), lon: z.number() });
const osm = z.object({
  elements: z.array(
    z.object({
      type: z.string(),
      id: z.number(),
      lat: z.number().optional(),
      lon: z.number().optional(),
      geometry: z.array(point).optional(),
      bounds: z.object({ minlat: z.number(), minlon: z.number(), maxlat: z.number(), maxlon: z.number() }).optional(),
      tags: z.record(z.string(), z.string()),
    }),
  ),
});
const frame = z
  .object({
    lng: z.number(),
    lat: z.number(),
    toLocal: z.tuple([z.number(), z.number(), z.number(), z.number()]),
    toLngLat: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  })
  .parse(await (await fetch(`${backend}/frame`)).json());
const raw: unknown = process.argv.includes("--replay")
  ? JSON.parse(await readFile(new URL("osm.json", base), "utf8"))
  : await (
      await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST",
        headers: { "User-Agent": "map-sketch/1.0" },
        body: new URLSearchParams({
          data: "[out:json][timeout:90];nwr[office=diplomatic](45.37,-75.76,45.47,-75.62);out center tags geom;",
        }),
      })
    ).json();
if (!process.argv.includes("--replay")) await writeFile(new URL("osm.json", base), JSON.stringify(raw));
const around = (rows: readonly Row[]): [number, number][] | null => {
  if (rows.length < 3) return null;
  const left = [...rows],
    [ax, ay, bx, by] = left.shift()!,
    ring: [number, number][] = [
      [ax, ay],
      [bx, by],
    ];
  while (true) {
    const [x, y] = ring[ring.length - 1],
      k = left.findIndex(([px, py]) => Math.hypot(px - x, py - y) < 0.05);
    if (k < 0) break;
    const [[, , nx, ny]] = left.splice(k, 1);
    ring.push([nx, ny]);
  }
  return ring.length > 3 ? ring : null;
};
const { toLocal } = bent(frame),
  included: Embassy[] = [],
  excluded: { name: string; source: string; reason: string }[] = [];
const SAME = 60,
  elements = osm
    .parse(raw)
    .elements.sort((a, b) => Number(Boolean(b.tags.building)) - Number(Boolean(a.tags.building)));
for (const e of elements) {
  const t = e.tags,
    name = t.name ?? `${e.type}/${e.id}`,
    source = `https://www.openstreetmap.org/${e.type}/${e.id}`;
  const reason =
    t.diplomatic !== "embassy" || !["yes", "high_commission"].includes(t.embassy)
      ? "Not a chancery: residence, branch, liaison or delegation"
      : !t.country || !/^[A-Z]{2}$/i.test(t.country) || t.country === "CA"
        ? "Missing or contradictory sending country"
        : ["addr:unit", "addr:floor", "addr:flats", "level"].some((k) => t[k])
          ? "Floor or suite office"
          : ["IR", "SY"].includes(t.country)
            ? "Historic closed mission; OSM diplomatic tag retained"
            : null;
  if (reason) {
    excluded.push({ name, source, reason });
    continue;
  }
  const b = e.bounds,
    spot = b ? { lon: (b.minlon + b.maxlon) / 2, lat: (b.minlat + b.maxlat) / 2 } : { lon: e.lon!, lat: e.lat! },
    [x, y] = toLocal(spot.lon, spot.lat);
  const response = await fetch(`${backend}/tile/${Math.floor(x / 128)}/${Math.floor(y / 128)}`);
  const tile = z.object({ own: z.array(z.number()), walls: z.string() }).safeParse(await response.json());
  const bytes = tile.success ? Buffer.from(tile.data.walls, "base64") : null,
    edges = bytes ? new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)) : null;
  const own = tile.success && edges ? ownerAt([{ own: tile.data.own, edges }], x, y) : null;
  const outline = e.geometry?.map((p) => toLocal(p.lon, p.lat)),
    ring = outline ?? (tile.success && edges && own !== null ? around(partsOf(edges, tile.data.own, own)) : null);
  if (included.some((o) => o.country === t.country.toLowerCase() && Math.hypot(o.x - x, o.y - y) < SAME)) {
    excluded.push({ name, source, reason: "The same embassy is drawn twice on the map" });
    continue;
  }
  if (!ring) {
    excluded.push({ name, source, reason: "No building at the point on the map" });
    continue;
  }
  included.push({
    name,
    country: t.country.toLowerCase(),
    x,
    y,
    own,
    ring,
    source,
    decision: outline
      ? t.building
        ? "Building outline on the map"
        : "Grounds outline on the map"
      : "Building around the point on the map",
  });
}
await writeFile(
  new URL("embassies.json", base),
  JSON.stringify(
    {
      source: "OpenStreetMap contributors, ODbL 1.0",
      query: "office=diplomatic; 45.37,-75.76,45.47,-75.62",
      frame,
      included,
      excluded,
    },
    null,
    2,
  ) + "\n",
);
console.log(`${included.length} included; ${excluded.length} excluded`);
