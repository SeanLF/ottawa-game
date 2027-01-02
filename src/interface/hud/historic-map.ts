import type { Map as Chart, LayerSpecification } from "maplibre-gl";
import { hatched, looks } from "./map-style.ts";

export const thenLayers = (lake?: LayerSpecification): Record<"ground" | "called", LayerSpecification[]> => {
  const wide = (more: number): NonNullable<Extract<LayerSpecification, { type: "line" }>["paint"]> => ({
    "line-width": [
      "interpolate",
      ["exponential", 1.6],
      ["zoom"],
      11,
      0.6 + more,
      14,
      ["+", 1.6 + more, ["*", 1.2, ["to-number", ["get", "main"], 0]]],
      18,
      17 + more * 1.5,
    ],
  });
  const shores: LayerSpecification[] = [
    ["then", { source: "then-water" }] as const,
    ...(lake && "source" in lake
      ? [["river", { source: lake.source as string, "source-layer": lake["source-layer"] }] as const]
      : []),
  ].flatMap(([which, from]) =>
    [1.5, 4.5, 8.5, 13.5].map(
      (offset, k): LayerSpecification => ({
        id: `then-shore-${which}-${k}`,
        type: "line",
        ...from,
        paint: { "line-width": 0.8, "line-offset": offset, "line-opacity": 0.75 - 0.17 * k },
      }),
    ),
  );
  const round = { "line-cap": "round", "line-join": "round" } as const,
    layers: LayerSpecification[] = [
      { id: "then-water", type: "fill", source: "then-water" },
      ...shores,
      { id: "then-casing", type: "line", source: "then-street", layout: round, paint: wide(1.1) },
      { id: "then-street", type: "line", source: "then-street", layout: round, paint: wide(0) },
      { id: "then-house", type: "fill", source: "then-house", minzoom: 13, paint: { "fill-pattern": "hatch" } },
      { id: "then-rim", type: "line", source: "then-house", minzoom: 13, paint: { "line-width": 1 } },
      {
        id: "then-rail",
        type: "line",
        source: "then-rail",
        paint: { "line-width": ["interpolate", ["linear"], ["zoom"], 11, 0.7, 17, 1.4] },
      },
      {
        id: "then-sleepers",
        type: "line",
        source: "then-rail",
        minzoom: 13,
        paint: { "line-width": ["interpolate", ["linear"], ["zoom"], 13, 3.5, 17, 8], "line-dasharray": [0.14, 0.9] },
      },
    ];
  const called: LayerSpecification[] = [
    {
      id: "then-name",
      type: "symbol",
      source: "then-street",
      minzoom: 14.4,
      layout: {
        "symbol-placement": "line",
        "text-field": ["get", "name"],
        "text-font": ["Baskerville", "Georgia", "serif"],
        "text-size": 12,
        "text-transform": "uppercase",
        "text-letter-spacing": 0.14,
      },
      paint: { "text-halo-width": 1.4 },
    },
    {
      id: "then-wet",
      type: "symbol",
      source: "then-water",
      minzoom: 14,
      filter: ["has", "name"],
      layout: {
        "text-field": ["get", "name"],
        "text-font": ["Baskerville", "Georgia", "serif"],
        "text-size": 12,
        "text-letter-spacing": 0.08,
        "text-max-width": 6,
      },
      paint: { "text-halo-width": 1.4 },
    },
  ];
  return { ground: layers, called };
};

export const then = async (map: Chart): Promise<void> => {
  const parts = (await import("../../place/buildings/old-town/bake-old-map.json")).default as unknown as Record<
    "street" | "rail" | "house" | "water",
    GeoJSON.FeatureCollection
  >;
  if (map.getSource("then-street")) return;
  for (const [name, data] of Object.entries(parts))
    map.addSource(`then-${name}`, {
      type: "geojson",
      data,
      ...(name === "street" && { attribution: "OpenHistoricalMap" }),
    });
  if (!map.hasImage("hatch")) map.addImage("hatch", hatched(looks.old.building, looks.old.rim), { pixelRatio: 2 });
  const { layers } = map.getStyle(),
    names = layers.find(({ type }) => type === "symbol")?.id,
    { ground, called } = thenLayers(layers.find(({ id }) => id === "water"));
  for (const layer of ground) map.addLayer(layer, names);
  for (const layer of called) map.addLayer(layer);
};
