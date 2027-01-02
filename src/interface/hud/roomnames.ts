import type { Map as Chart, GeoJSONSource, PointLike, SymbolLayerSpecification } from "maplibre-gl";
import { among } from "../../base/city-styles/city.ts";
import { toLngLat } from "../../base/core/map-frame.ts";
import { say, words } from "../../base/core/translation.ts";
import { world } from "../../base/core/world-settings.ts";
import { type Named, ROOMS } from "../../place/buildings/interiors/rooms.ts";

const FROM = 14.8,
  SLACK = 6;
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
  const end = words.on(() => {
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
    end,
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
    at: ({ x, y }: { x: number; y: number }): Named | null => {
      const box: [PointLike, PointLike] = [
          [x - SLACK, y - SLACK],
          [x + SLACK, y + SLACK],
        ],
        [hit] = map.queryRenderedFeatures(box, { layers: ["rooms"] });
      return own.find((r) => r.id === hit?.properties.id) ?? null;
    },
    called: (name: string): Named | null =>
      ROOMS.find((r) => r.name === name && marks.has(name) && among(r.cities, world.get().style)) ?? null,
  };
};
