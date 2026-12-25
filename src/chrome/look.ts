import type { LayerSpecification, Map as Chart, StyleSpecification } from "maplibre-gl";

export const styleUrl = "https://tiles.openfreemap.org/styles/liberty";
const today = {
  land: "#f4f2ed", park: "#d3e8c5", wood: "#c6e0b8", water: "#a9d4ec", building: "#e8e4dc", rim: "#dcd7cd",
  edge: "#ddd8ce", lane: "#ffffff", main: "#ffffff", fast: "#fbe7b2", path: "#e4ddd0", rail: "#d6d1c8",
  text: "#5c5a55", halo: "#ffffff", wet: "#3f7fa3", place: "#33322f", photo: "#1a7bf2",
};
const dream: typeof today = {
  land: "#e3edd3", park: "#b7d99c", wood: "#a3cd88", water: "#8ccfd3", building: "#d6d8b4", rim: "#c5caa0",
  edge: "#cfd8b4", lane: "#fbf5e4", main: "#fbf5e4", fast: "#f3dfae", path: "#f0e6c9", rail: "#c9cfae",
  text: "#4b5a3a", halo: "#f7faee", wet: "#2f7f85", place: "#2f3b22", photo: "#1a7bf2",
};
const night: typeof today = {
  land: "#1c1f23", park: "#1d3a29", wood: "#193223", water: "#1c4d78", building: "#4b525c", rim: "#727b87",
  edge: "#121416", lane: "#79828d", main: "#98a2ae", fast: "#c09a45", path: "#87919c", rail: "#6d757e",
  text: "#eceff2", halo: "#14171a", wet: "#b4dcf8", place: "#ffffff", photo: "#5aa9ff",
};
/** The town of 1893, in the soft colours of a map on paper. */
const old: typeof today = {
  land: "#f1eadb", park: "#dfe3c6", wood: "#d3dab8", water: "#b7d0d3", building: "#cfa88c", rim: "#b98f73",
  edge: "#d3c7ae", lane: "#fffaf0", main: "#fffaf0", fast: "#fffaf0", path: "#e8dfca", rail: "#7d6c58",
  text: "#5f4f3d", halo: "#fbf6ea", wet: "#47727a", place: "#3b2f23", photo: "#1a7bf2",
};
export type Look = "today" | "dream" | "night" | "old" | "old night";
export const looks: Record<Look, typeof today> = { today, dream, night, old, "old night": night };
export const lookOf = (dreaming: boolean, dark: boolean, then = false): Look => (then ? (dark ? "old night" : "old") : dark ? "night" : dreaming ? "dream" : "today");
type Tone = keyof typeof today;
const wear: [RegExp, Tone, Tone?][] = [
  [/^background$/, "land"],
  [/^(park|landcover_grass|landuse_pitch|landuse_cemetery)$/, "park"],
  [/^landcover_wood$/, "wood"],
  [/^(water|waterway_river|waterway_other)$/, "water"],
  [/^building$/, "building", "rim"],
  [/^(road|bridge)_(minor|street|link|secondary_tertiary|trunk_primary|motorway|motorway_link)_casing$/, "edge"],
  [/^(road|bridge)_path_pedestrian$/, "path"],
  [/^(road|bridge)_(minor|street|link)$/, "lane"],
  [/^(road|bridge)_(secondary_tertiary|trunk_primary)$/, "main"],
  [/^(road|bridge)_motorway(_link)?$/, "fast"],
  [/^(road|bridge)_major_rail$/, "rail"],
  [/^then-casing$/, "edge"],
  [/^then-(street|sleepers)$/, "lane"],
  [/^then-rail$/, "rail"],
  [/^then-house$/, "building", "rim"],
  [/^then-water$/, "water"],
  [/^(highway-name-(minor|major)|then-name)$/, "text", "halo"],
  [/^(water_name_(line|point)_label|then-wet)$/, "wet", "halo"],
  [/^(label_(city|city_capital|town)|landmarks)$/, "place", "halo"],
];
const colours = (layer: { id: string; type: string }, tones: typeof today): Record<string, string> => {
  const found = wear.find(([name]) => name.test(layer.id));
  if (!found) return {};
  const [, one, two] = found, a = tones[one], b = two && tones[two];
  if (layer.type === "background") return { "background-color": a };
  if (layer.type === "line") return { "line-color": a };
  if (layer.type === "fill") return { "fill-color": a, "fill-outline-color": b ?? a };
  return b ? { "text-color": a, "text-halo-color": b } : {};
};
const plain = (layer: LayerSpecification): LayerSpecification => {
  const paint = { ...layer.paint, ...colours(layer, today) } as Record<string, unknown>, layout = { ...layer.layout } as Record<string, unknown>, more: Record<string, unknown> = {};
  if (layer.type === "fill") delete paint["fill-opacity"];
  if (layer.type === "symbol") {
    delete layout["icon-image"];
    paint["text-halo-width"] = 1.4;
    if (layer.id.startsWith("highway-name")) layout["text-size"] = 11;
    if (layer.id.startsWith("highway-name")) more.minzoom = layer.id.endsWith("major") ? 14 : 15.4;
    if (layer.id.startsWith("water")) Object.assign(layout, { "text-size": 11, "text-letter-spacing": 0.05 });
  }
  if (layer.id.startsWith("label_")) more.maxzoom = 13;
  if (layer.id === "building") Object.assign(more, { minzoom: 14, maxzoom: 24 });
  return { ...layer, ...more, paint, layout } as LayerSpecification;
};
export const quiet = (next: StyleSpecification): StyleSpecification => ({
  ...next, transition: { duration: 500, delay: 0 }, layers: next.layers.filter((l) => wear.some(([name]) => name.test(l.id))).map(plain),
});
export interface Laid { layer: LayerSpecification; before?: string }
export const stages = (layers: LayerSpecification[]): Laid[][] => {
  const there = new Set<string>();
  return [...new Set(layers.map((l) => l.type))].map((type) => layers.filter((l) => l.type === type).map((layer) => {
    const before = layers.slice(layers.indexOf(layer) + 1).find((l) => there.has(l.id))?.id;
    there.add(layer.id);
    return before ? { layer, before } : { layer };
  }));
};
/** What of the map of today was not there in 1893. */
const younger = /^(park|landcover_.*|landuse_.*|building|highway-name-.*|(road|bridge)_.*)$/;
export const dress = (map: Chart, look: Look) => {
  const then = look.startsWith("old");
  for (const { id } of map.getStyle().layers) if (younger.test(id) || id.startsWith("then-")) map.setLayoutProperty(id, "visibility", id.startsWith("then-") === then ? "visible" : "none");
  for (const layer of map.getStyle().layers) for (const [key, value] of Object.entries(colours(layer, looks[look]))) map.setPaintProperty(layer.id, key as never, value as never);
};
export const photoColour = today.photo;
