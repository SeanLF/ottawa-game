import type { GeoJSONSourceSpecification, SymbolLayerSpecification } from "maplibre-gl";

export const marksOf = (
  marks: readonly { name: string; mx: number; my: number; then: boolean }[],
  place: (x: number, y: number) => [number, number],
): GeoJSONSourceSpecification => ({
  type: "geojson",
  data: {
    type: "FeatureCollection",
    features: marks.map(({ name, mx, my, then }) => ({
      type: "Feature",
      properties: { name, then },
      geometry: { type: "Point", coordinates: place(mx, my) },
    })),
  },
});
export const markLayer: SymbolLayerSpecification = {
  id: "landmarks",
  type: "symbol",
  source: "landmarks",
  minzoom: 14.2,
  layout: {
    "text-field": ["get", "name"],
    "text-font": ["Noto Sans Bold"],
    "text-size": 11,
    "text-max-width": 8,
    "text-padding": 6,
  },
  paint: { "text-halo-width": 1.4 },
};
