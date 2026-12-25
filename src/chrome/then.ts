import type { LayerSpecification, Map as Chart } from "maplibre-gl";

/** Puts the streets, railways, waters and houses of 1893 on his map, under its names. They stay hidden until `dress` shows them. */
export const then = async (map: Chart): Promise<void> => {
  const parts = (await import("../old/map.json")).default as unknown as Record<"street" | "rail" | "house" | "water", GeoJSON.FeatureCollection>;
  if (map.getSource("then-street")) return;
  for (const [name, data] of Object.entries(parts)) map.addSource(`then-${name}`, { type: "geojson", data, ...(name === "street" && { attribution: "OpenHistoricalMap" }) });
  const names = map.getStyle().layers.find(({ type }) => type === "symbol")?.id, wide = (more: number): NonNullable<Extract<LayerSpecification, { type: "line" }>["paint"]> => ({ "line-width": ["interpolate", ["exponential", 1.6], ["zoom"], 11, 0.6 + more, 14, ["+", 1.6 + more, ["*", 1.2, ["to-number", ["get", "main"], 0]]], 18, 17 + more * 1.5] });
  const round = { "line-cap": "round", "line-join": "round" } as const, layers: LayerSpecification[] = [
    { id: "then-water", type: "fill", source: "then-water" },
    { id: "then-casing", type: "line", source: "then-street", layout: round, paint: wide(1.6) },
    { id: "then-street", type: "line", source: "then-street", layout: round, paint: wide(0) },
    { id: "then-house", type: "fill", source: "then-house", minzoom: 13 },
    { id: "then-rail", type: "line", source: "then-rail", paint: { "line-width": ["interpolate", ["linear"], ["zoom"], 11, 1, 17, 3.4] } },
    { id: "then-sleepers", type: "line", source: "then-rail", minzoom: 13, paint: { "line-width": ["interpolate", ["linear"], ["zoom"], 13, 0.6, 17, 1.8], "line-dasharray": [4, 4] } },
  ];
  for (const layer of layers) map.addLayer(layer, names);
  map.addLayer({ id: "then-name", type: "symbol", source: "then-street", minzoom: 14.4, layout: { "symbol-placement": "line", "text-field": ["get", "name"], "text-font": ["Noto Sans Regular"], "text-size": 11 }, paint: { "text-halo-width": 1.4 } });
  map.addLayer({ id: "then-wet", type: "symbol", source: "then-water", minzoom: 14, filter: ["has", "name"], layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Italic"], "text-size": 11, "text-letter-spacing": 0.05, "text-max-width": 6 }, paint: { "text-halo-width": 1.4 } });
};
