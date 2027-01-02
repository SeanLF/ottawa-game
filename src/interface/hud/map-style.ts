import type { Map as Chart, LayerSpecification, StyleSpecification } from "maplibre-gl";

export const styleUrl = "https://tiles.openfreemap.org/styles/liberty";
const today = {
  land: "#f4f2ed",
  park: "#d3e8c5",
  wood: "#c6e0b8",
  water: "#a9d4ec",
  building: "#e8e4dc",
  rim: "#dcd7cd",
  edge: "#ddd8ce",
  lane: "#ffffff",
  main: "#ffffff",
  fast: "#fbe7b2",
  path: "#e4ddd0",
  rail: "#d6d1c8",
  text: "#5c5a55",
  halo: "#ffffff",
  wet: "#3f7fa3",
  place: "#33322f",
  photo: "#1a7bf2",
  room: "#1566cf",
};
const dream: typeof today = {
  land: "#e3edd3",
  park: "#b7d99c",
  wood: "#a3cd88",
  water: "#8ccfd3",
  building: "#d6d8b4",
  rim: "#c5caa0",
  edge: "#cfd8b4",
  lane: "#fbf5e4",
  main: "#fbf5e4",
  fast: "#f3dfae",
  path: "#f0e6c9",
  rail: "#c9cfae",
  text: "#4b5a3a",
  halo: "#f7faee",
  wet: "#2f7f85",
  place: "#2f3b22",
  photo: "#1a7bf2",
  room: "#1566cf",
};
const night: typeof today = {
  land: "#1c1f23",
  park: "#1d3a29",
  wood: "#193223",
  water: "#1c4d78",
  building: "#4b525c",
  rim: "#727b87",
  edge: "#121416",
  lane: "#79828d",
  main: "#98a2ae",
  fast: "#c09a45",
  path: "#87919c",
  rail: "#6d757e",
  text: "#eceff2",
  halo: "#14171a",
  wet: "#b4dcf8",
  place: "#ffffff",
  photo: "#5aa9ff",
  room: "#8cc4ff",
};
const old: typeof today = {
  land: "#efe2c4",
  park: "#d9d8a8",
  wood: "#cdcf9a",
  water: "#b9cdc4",
  building: "#c4745a",
  rim: "#5b3a2a",
  edge: "#6a5338",
  lane: "#f8efd8",
  main: "#f8efd8",
  fast: "#f8efd8",
  path: "#e8dfca",
  rail: "#2f2318",
  text: "#3f2f1f",
  halo: "#f3e8cd",
  wet: "#2f5a5c",
  place: "#2a1d12",
  photo: "#1a7bf2",
  room: "#8a2f1c",
};
const lamp: typeof today = {
  land: "#2b2116",
  park: "#33321b",
  wood: "#2c2f1a",
  water: "#1f3a3c",
  building: "#7a4531",
  rim: "#d09a72",
  edge: "#96794f",
  lane: "#453723",
  main: "#453723",
  fast: "#453723",
  path: "#453723",
  rail: "#d8bd8d",
  text: "#f0dfbb",
  halo: "#20170e",
  wet: "#b9dbd6",
  place: "#fbeccb",
  photo: "#1a7bf2",
  room: "#f2b48f",
};
export type Look = "today" | "dream" | "night" | "old" | "old night";
export const PLAIN: Look = "today";
export const looks: Record<Look, typeof today> = { today, dream, night, old, "old night": lamp };
export const lookOf = (dreaming: boolean, dark: boolean, then = false): Look =>
  then ? (dark ? "old night" : "old") : dark ? "night" : dreaming ? "dream" : "today";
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
  [/^then-street$/, "lane"],
  [/^then-(rail|sleepers)$/, "rail"],
  [/^then-shore/, "wet"],
  [/^then-house$/, "building", "rim"],
  [/^then-rim$/, "rim"],
  [/^then-water$/, "water"],
  [/^(highway-name-(minor|major)|then-name)$/, "text", "halo"],
  [/^(water_name_(line|point)_label|then-wet)$/, "wet", "halo"],
  [/^(label_(city|city_capital|town)|landmarks)$/, "place", "halo"],
  [/^rooms$/, "room", "halo"],
];
export const colours = (layer: { id: string; type: string }, tones: typeof today): Record<string, string> => {
  const found = wear.find(([name]) => name.test(layer.id));
  if (!found) return {};
  const [, one, two] = found,
    a = tones[one],
    b = two && tones[two];
  if (layer.type === "background") return { "background-color": a };
  if (layer.type === "line") return { "line-color": a };
  if (layer.type === "fill") return { "fill-color": a, "fill-outline-color": b ?? a };
  return b ? { "text-color": a, "text-halo-color": b } : {};
};
const plain = (layer: LayerSpecification): LayerSpecification => {
  const paint = { ...layer.paint, ...colours(layer, today) } as Record<string, unknown>,
    layout = { ...layer.layout } as Record<string, unknown>,
    more: Record<string, unknown> = {};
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
  ...next,
  transition: { duration: 500, delay: 0 },
  layers: next.layers.filter((l) => wear.some(([name]) => name.test(l.id))).map(plain),
});
export interface Laid {
  layer: LayerSpecification;
  before?: string;
}
export const stages = (layers: LayerSpecification[]): Laid[][] => {
  const there = new Set<string>();
  return [...new Set(layers.map((l) => l.type))].map((type) =>
    layers
      .filter((l) => l.type === type)
      .map((layer) => {
        const before = layers.slice(layers.indexOf(layer) + 1).find((l) => there.has(l.id))?.id;
        there.add(layer.id);
        return before ? { layer, before } : { layer };
      }),
  );
};
export const hatched = (wash: string, ink: string): { width: number; height: number; data: Uint8ClampedArray } => {
  const n = 12,
    data = new Uint8ClampedArray(n * n * 4),
    rgb = (code: string): number[] => [1, 3, 5].map((k) => Number.parseInt(code.slice(k, k + 2), 16)),
    a = rgb(wash),
    b = rgb(ink);
  for (let y = 0; y < n; y += 1)
    for (let x = 0; x < n; x += 1) {
      const k = (x + y) % 6,
        share = k === 0 ? 0.75 : k === 1 ? 0.3 : 0;
      data.set([...a.map((v, c) => v + (b[c] - v) * share), 255], (y * n + x) * 4);
    }
  return { width: n, height: n, data };
};
const younger = /^(park|landcover_.*|landuse_.*|building|highway-name-.*|(road|bridge)_.*)$/;
const FACES = {
    "then-name": ["Baskerville", "Georgia", "serif"],
    landmarks: ["Copperplate", "Georgia", "serif"],
    water: ["Baskerville", "Georgia", "serif"],
  },
  SANS = { landmarks: ["Noto Sans Bold"], water: ["Noto Sans Italic"] };
const NAMES = ["landmarks", "rooms"];
export const agedLook = (look: Look): boolean => look.startsWith("old");
export const seenIn = (id: string, then: boolean): boolean => {
  const aged = id.startsWith("then-");
  return aged || younger.test(id) ? aged === then : true;
};
export const facesOf = (id: string, then: boolean): string[] | null => {
  const kind = id.startsWith("water") ? "water" : NAMES.includes(id) ? "landmarks" : null;
  return kind && (then ? FACES : SANS)[kind];
};
export const shouted = (id: string, then: boolean): boolean => then && NAMES.includes(id);
let glyphs: string | null = null;
export const dress = (map: Chart, look: Look) => {
  const then = agedLook(look),
    from = map.getGlyphs();
  glyphs ??= from;
  if ((from === null) !== then) {
    map.setGlyphs(then ? null : glyphs);
    for (const { id, type } of map.getStyle().layers)
      if (type === "symbol") {
        const faces = facesOf(id, then);
        if (faces) map.setLayoutProperty(id, "text-font", faces);
      }
    for (const id of NAMES)
      if (map.getLayer(id)) map.setLayoutProperty(id, "text-transform", shouted(id, then) ? "uppercase" : "none");
  }
  if (then && map.hasImage("hatch")) map.updateImage("hatch", hatched(looks[look].building, looks[look].rim));
  for (const { id } of map.getStyle().layers)
    if (younger.test(id) || id.startsWith("then-"))
      map.setLayoutProperty(id, "visibility", seenIn(id, then) ? "visible" : "none");
  for (const layer of map.getStyle().layers)
    for (const [key, value] of Object.entries(colours(layer, looks[look])))
      map.setPaintProperty(layer.id, key as never, value as never);
};
