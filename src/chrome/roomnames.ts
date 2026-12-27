import { among } from "../cities/city";
import type { GeoJSONSource, Map as Chart, PointLike, SymbolLayerSpecification } from "maplibre-gl";
import { toLngLat } from "../core/frame";
import { type Named, ROOMS } from "../inside/rooms.ts";
import { say, words } from "../shell/words.ts";
import { world } from "../core/world";

/** From how near they stand on the map, and how far beside a name a finger still means it, in pixels. */
const FROM = 14.8,
  SLACK = 6;
/** A name stands in its room, or under or over the name of a house that is there already. In ems of its own type: farther away nobody would know which room it means. */
const BESIDE: NonNullable<SymbolLayerSpecification["layout"]>["text-variable-anchor-offset"] = [
  "center",
  [0, 0],
  "top",
  [0, 1.7],
  "bottom",
  [0, -1.7],
  "top",
  [0, 3],
  "bottom",
  [0, -3],
];
/** The names of the rooms he can come to, each beside the house it is in. A room that is called like its house has the name of that alone: `marks` are the names that stand on the map already. */
export const roomNames = (map: Chart, marks: ReadonlySet<string>) => {
  const own = ROOMS.filter((r) => !marks.has(r.name)),
    data = (): GeoJSON.FeatureCollection => ({
      type: "FeatureCollection",
      features: own.map((r, order) => ({
        type: "Feature",
        properties: { id: r.id, name: say(r.name), order },
        geometry: { type: "Point", coordinates: toLngLat(...r.at) },
      })),
    });
  let worn = "";
  map.addSource("rooms", { type: "geojson", data: data() });
  map.addLayer(
    {
      id: "rooms",
      type: "symbol",
      source: "rooms",
      minzoom: FROM,
      layout: {
        "text-field": ["get", "name"],
        "text-font": ["Noto Sans Bold"],
        "text-size": 11,
        "text-max-width": 10,
        "text-padding": 3,
        "text-variable-anchor-offset": BESIDE,
        "text-justify": "auto",
        "symbol-sort-key": ["get", "order"],
      },
      paint: { "text-halo-width": 1.4 },
    },
    "landmarks",
  );
  words.on(() => {
    void map.getSource<GeoJSONSource>("rooms")?.setData(data());
  });
  for (const [when, cursor] of [
    ["mouseenter", "pointer"],
    ["mouseleave", ""],
  ] as const)
    map.on(when, ["rooms", "landmarks"], () => {
      map.getCanvas().style.cursor = cursor;
    });
  return {
    /** Only what stands in his city, and nothing that the plan of a house says already, and on the small map nothing, for it has no room: `house` and `level` are the plan on the map. */
    step: (house: string | null, level: number, large: boolean): void => {
      const { style } = world.get(),
        next = `${style} ${house} ${level} ${large}`;
      if (next === worn) return;
      worn = next;
      map.setFilter("rooms", [
        "in",
        ["get", "id"],
        [
          "literal",
          own
            .filter((r) => large && among(r.cities, style) && !(r.house === house && r.level === level))
            .map((r) => r.id),
        ],
      ]);
    },
    /** The room whose name is at a point of the map. */
    at: ({ x, y }: { x: number; y: number }): Named | null => {
      const box: [PointLike, PointLike] = [
          [x - SLACK, y - SLACK],
          [x + SLACK, y + SLACK],
        ],
        [hit] = map.queryRenderedFeatures(box, { layers: ["rooms"] });
      return own.find((r) => r.id === hit?.properties.id) ?? null;
    },
    /** The room that has the name of a house on the map, in his city. */
    called: (name: string): Named | null =>
      ROOMS.find((r) => r.name === name && marks.has(name) && among(r.cities, world.get().style)) ?? null,
  };
};
