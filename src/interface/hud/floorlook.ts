import type { LayerSpecification } from "maplibre-gl";
import type { Look } from "./map-style.ts";

const today = {
  base: "#d9d2c5",
  hall: "#fffdf8",
  rest: "#e6e1d8",
  rim: "#cfc6b6",
  stairs: "#8f98a3",
  tread: "#ffffff",
  door: "#1a7bf2",
  ink: "#5f594f",
  halo: "#ffffff",
  veil: "#f4f2ed",
  clothes: "#f4e7cd",
  food: "#fbdcc0",
  care: "#f7d9dd",
  tech: "#d7e3f1",
  live: "#d9ebcf",
  wash: "#dcd9f0",
};
const dream: typeof today = {
  base: "#c3c79f",
  hall: "#fbf7e6",
  rest: "#dadfbf",
  rim: "#b7bd92",
  stairs: "#8a7a58",
  tread: "#fff8e6",
  door: "#1a7bf2",
  ink: "#4b5a3a",
  halo: "#fbf7e6",
  veil: "#e3edd3",
  clothes: "#efe2b4",
  food: "#f6d3a6",
  care: "#efd0bf",
  tech: "#cbdcc9",
  live: "#c4dfa6",
  wash: "#c9dbe0",
};
const night: typeof today = {
  base: "#2b2f34",
  hall: "#3a3f45",
  rest: "#33383d",
  rim: "#4a5057",
  stairs: "#8f98a3",
  tread: "#cfd4da",
  door: "#5aa9ff",
  ink: "#e4e6e9",
  halo: "#23262a",
  veil: "#23262a",
  clothes: "#4a4232",
  food: "#4d3b2c",
  care: "#4a373b",
  tech: "#33414f",
  live: "#374534",
  wash: "#3d3a4f",
};
export const floorLooks: Record<Look, typeof today> = { today, dream, night, old: today, "old night": night };
export type Tone = keyof typeof today;
type Widths = { base: number; stops: readonly (readonly [zoom: number, wide: number])[] };
export interface FloorRow {
  id: string;
  on: "ground" | "plan";
  part: "veil" | "base" | "hall" | "room" | "stairs" | "door" | "name";
  tone: Tone;
  alpha?: number;
  rim?: Tone;
  wide?: Widths;
  cap?: "butt" | "round";
  dash?: number[];
}
export const NAME = {
  from: 16.8,
  size: {
    base: 1,
    stops: [
      [17, 9.5],
      [19, 12.5],
    ],
  } as Widths,
  most: 7,
  padding: 3,
  halo: 1.2,
  tone: "ink",
  ring: "halo",
} as const;
const METRES = 109880,
  wide = (metres: number): Widths => ({
    base: 2,
    stops: [15, 21].map((zoom) => [zoom, ((metres * 2 ** zoom) / METRES) * 2] as const),
  });
export const FLOOR: readonly FloorRow[] = [
  { id: "floor-veil", on: "ground", part: "veil", tone: "veil", alpha: 0.62 },
  { id: "floor-base", on: "ground", part: "base", tone: "base" },
  { id: "floor-hall", on: "plan", part: "hall", tone: "hall", rim: "hall" },
  { id: "floor-room", on: "plan", part: "room", tone: "rest", rim: "rim" },
  { id: "floor-stairs", on: "plan", part: "stairs", tone: "stairs", wide: wide(2.2), cap: "butt" },
  { id: "floor-tread", on: "plan", part: "stairs", tone: "tread", wide: wide(1.7), dash: [0.12, 0.2] },
  {
    id: "floor-door",
    on: "plan",
    part: "door",
    tone: "door",
    wide: {
      base: 1,
      stops: [
        [16, 2],
        [19, 5],
      ],
    },
    cap: "round",
  },
  { id: "floor-name", on: "plan", part: "name", tone: "ink" },
];
const GROUPS: Partial<Record<Tone, string[]>> = {
  clothes: ["clothes", "home", "shop", "big"],
  food: ["food", "market"],
  care: ["health", "beauty"],
  tech: ["tech", "service"],
  live: ["sport", "other"],
  wash: ["toilets"],
};
export const toneOf = (group: string): Tone =>
  (Object.entries(GROUPS).find(([, groups]) => groups.includes(group))?.[0] as Tone | undefined) ?? "rest";
export const widthAt = ({ base, stops }: Widths, zoom: number): number => {
  const k = Math.max(
      1,
      stops.findIndex(([z]) => z >= zoom),
    ),
    [[z0, a], [z1, b]] = zoom >= stops[stops.length - 1][0] ? stops.slice(-2) : [stops[k - 1], stops[k]],
    at = Math.max(z0, Math.min(z1, zoom)),
    t = base === 1 ? (at - z0) / (z1 - z0) : (base ** (at - z0) - 1) / (base ** (z1 - z0) - 1);
  return a + (b - a) * t;
};
const grows = ({ base, stops }: Widths): unknown => [
  "interpolate",
  base === 1 ? ["linear"] : ["exponential", base],
  ["zoom"],
  ...stops.flat(),
];
export const floorLayers = (look: Look): LayerSpecification[] => {
  const t = floorLooks[look];
  return FLOOR.map((row) => {
    const { id, on, part, tone, alpha, rim, wide: w, cap, dash } = row,
      base = { id, source: on === "ground" ? "mall-ground" : "mall" };
    if (part === "name")
      return {
        ...base,
        type: "symbol",
        minzoom: NAME.from,
        layout: {
          "text-field": ["get", "name"],
          "text-font": ["Noto Sans Bold"],
          "text-size": grows(NAME.size),
          "text-max-width": NAME.most,
          "text-padding": NAME.padding,
          "symbol-sort-key": ["-", 0, ["get", "size"]],
        },
        paint: { "text-color": t[NAME.tone], "text-halo-color": t[NAME.ring], "text-halo-width": NAME.halo },
      };
    if (w)
      return {
        ...base,
        type: "line",
        ...(cap && { layout: { "line-cap": cap } }),
        paint: { "line-color": t[tone], "line-width": grows(w), ...(dash && { "line-dasharray": dash }) },
      };
    return {
      ...base,
      type: "fill",
      ...(on === "ground" && { filter: ["==", ["get", "part"], part] }),
      paint: {
        "fill-color":
          part === "room"
            ? [
                "match",
                ["get", "group"],
                ...Object.entries(GROUPS).flatMap(([name, groups]) => [groups, t[name as Tone]]),
                t.rest,
              ]
            : t[tone],
        ...(alpha && { "fill-opacity": alpha }),
        ...(rim && { "fill-outline-color": t[rim] }),
      },
    };
  }) as LayerSpecification[];
};
