import { readFile, writeFile } from "node:fs/promises";
import { z } from "zod";
import { bent } from "../core/bent.ts";
import { ownerAt } from "../shell/owner.ts";

const base = new URL("./", import.meta.url),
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
// Replay the captured response without spending another Overpass request.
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
const { toLocal } = bent(frame),
  included = [],
  excluded = [];
for (const e of osm.parse(raw).elements) {
  const t = e.tags,
    name = t.name ?? `${e.type}/${e.id}`,
    source = `https://www.openstreetmap.org/${e.type}/${e.id}`;
  const reason =
    t.diplomatic !== "embassy" || !["yes", "high_commission"].includes(t.embassy)
      ? "Not a chancery: residence, branch, liaison or delegation"
      : !t.country || t.country === "CA"
        ? "Missing or contradictory sending country"
        : ["addr:unit", "addr:floor", "addr:flats", "level"].some((k) => t[k])
          ? "Floor or suite office"
          : !t.building || !e.geometry
            ? "Whole-building occupation unproven: node or grounds only"
            : ["IR", "SY"].includes(t.country)
              ? "Historic closed mission; OSM diplomatic tag retained"
              : null;
  if (reason) {
    excluded.push({ name, source, reason });
    continue;
  }
  const ring = e.geometry!.map((p) => toLocal(p.lon, p.lat)),
    b = e.bounds!,
    [x, y] = toLocal((b.minlon + b.maxlon) / 2, (b.minlat + b.maxlat) / 2);
  const response = await fetch(`${backend}/tile/${Math.floor(x / 128)}/${Math.floor(y / 128)}`);
  const tile = z.object({ own: z.array(z.number()), walls: z.string() }).safeParse(await response.json());
  const bytes = tile.success ? Buffer.from(tile.data.walls, "base64") : null,
    edges = bytes ? new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)) : null;
  const own = tile.success && edges ? ownerAt([{ own: tile.data.own, edges }], x, y) : null;
  included.push({
    name,
    country: t.country.toLowerCase(),
    x,
    y,
    own,
    ring,
    source,
    decision: "Embassy and building tags share the same OSM outline; no suite/floor tag",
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
