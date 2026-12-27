import type { FilterSpecification, GeoJSONSource, LayerSpecification, Map as Chart, Marker } from "maplibre-gl";
import type { FeatureCollection } from "geojson";
import type { World } from "../page/chrome";
import { toLngLat, toLocal } from "../core/frame";
import { aside, covers, drawing } from "../inside/drawing";
import type { Plan } from "../inside/plan";
import type { Look } from "./look";
import { see, show } from "./view";

const CLOSE = 18,
  NEAR = 16.6,
  SETTLE = { in: 0.4, out: 2.2 },
  METRES = 109880;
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
const looks: Record<Look, typeof today> = { today, dream, night, old: today, "old night": night };
type Tone = keyof typeof today;
const GROUPS: Partial<Record<Tone, string[]>> = {
  clothes: ["clothes", "home", "shop", "big"],
  food: ["food", "market"],
  care: ["health", "beauty"],
  tech: ["tech", "service"],
  live: ["sport", "other"],
  wash: ["toilets"],
};
const wide = (metres: number) =>
  [
    "interpolate",
    ["exponential", 2],
    ["zoom"],
    15,
    ((metres * 2 ** 15) / METRES) * 2,
    21,
    ((metres * 2 ** 21) / METRES) * 2,
  ] as const;
const only = (part: string, level: number): FilterSpecification => [
  "all",
  ["==", ["get", "part"], part],
  ["==", ["get", "level"], level],
];
const layers = (t: typeof today): LayerSpecification[] => [
  {
    id: "floor-veil",
    type: "fill",
    source: "mall-ground",
    filter: ["==", ["get", "part"], "veil"],
    paint: { "fill-color": t.veil, "fill-opacity": 0.62 },
  },
  {
    id: "floor-base",
    type: "fill",
    source: "mall-ground",
    filter: ["==", ["get", "part"], "base"],
    paint: { "fill-color": t.base },
  },
  { id: "floor-hall", type: "fill", source: "mall", paint: { "fill-color": t.hall, "fill-outline-color": t.hall } },
  {
    id: "floor-room",
    type: "fill",
    source: "mall",
    paint: {
      "fill-color": [
        "match",
        ["get", "group"],
        ...Object.entries(GROUPS).flatMap(([tone, groups]) => [groups, t[tone as Tone]]),
        t.rest,
      ] as never,
      "fill-outline-color": t.rim,
    },
  },
  {
    id: "floor-stairs",
    type: "line",
    source: "mall",
    layout: { "line-cap": "butt" },
    paint: { "line-color": t.stairs, "line-width": wide(2.2) as never },
  },
  {
    id: "floor-tread",
    type: "line",
    source: "mall",
    paint: { "line-color": t.tread, "line-width": wide(1.7) as never, "line-dasharray": [0.12, 0.2] },
  },
  {
    id: "floor-door",
    type: "line",
    source: "mall",
    layout: { "line-cap": "round" },
    paint: { "line-color": t.door, "line-width": ["interpolate", ["linear"], ["zoom"], 16, 2, 19, 5] },
  },
  {
    id: "floor-name",
    type: "symbol",
    source: "mall",
    minzoom: 16.8,
    layout: {
      "text-field": ["get", "name"],
      "text-font": ["Noto Sans Bold"],
      "text-size": ["interpolate", ["linear"], ["zoom"], 17, 9.5, 19, 12.5],
      "text-max-width": 7,
      "text-padding": 3,
      "symbol-sort-key": ["-", 0, ["get", "size"]],
    },
    paint: { "text-color": t.ink, "text-halo-color": t.halo, "text-halo-width": 1.2 },
  },
];
const PARTS: Record<string, string> = {
  "floor-hall": "hall",
  "floor-room": "room",
  "floor-stairs": "stairs",
  "floor-tread": "stairs",
  "floor-door": "door",
  "floor-name": "name",
};
const EDGE = [
  [-180, -85],
  [180, -85],
  [180, 85],
  [-180, 85],
  [-180, -85],
];

/** The floor of the shopping centre on the map, or of another house while you are in it: yours, or the one you ask for. */
export const floors = (
  map: Chart,
  world: World,
  mark: Marker,
  /** The map goes there: the floor he asks for is not where he looks. */ goes: (x: number, y: number) => void,
) => {
  const { me } = world;
  let plan: Plan | null = null,
    mine: number | null = null,
    asked: number | null = null,
    shown: number | null = null,
    since = 0,
    close = false,
    before = map.getZoom(),
    look: Look = "today";
  const ground = (p: Plan): FeatureCollection => {
    const outline = p.outline.map((r) => [...r, r[0]].map(([x, y]) => toLngLat(x, y)));
    return {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { part: "veil" },
          geometry: { type: "Polygon", coordinates: [EDGE, ...outline] },
        },
        {
          type: "Feature",
          properties: { part: "base" },
          geometry: { type: "MultiPolygon", coordinates: outline.map((r) => [r]) },
        },
      ],
    };
  };
  const begin = (p: Plan): void => {
    plan = p;
    const first = map.getStyle().layers.find((l) => l.type === "symbol")?.id;
    map.addSource("mall", { type: "geojson", data: drawing(p, toLngLat), maxzoom: 20, tolerance: 0.05 });
    map.addSource("mall-ground", { type: "geojson", data: ground(p) });
    for (const l of layers(looks[look])) {
      map.addLayer(l, l.type === "symbol" ? undefined : first);
      map.setLayoutProperty(l.id, "visibility", "none");
    }
    show(
      "floors",
      p.stories.map((s) => s.level),
    );
  };
  const draw = (level: number | null): void => {
    for (const { id } of layers(today)) {
      if (level !== null && PARTS[id]) map.setFilter(id, only(PARTS[id], level));
      map.setLayoutProperty(id, "visibility", level === null ? "none" : "visible");
    }
    shown = level;
    show("floor", level);
  };
  const zoom = (into: boolean): void => {
    close = into;
    if (into) before = map.getZoom();
    map.easeTo({ center: toLngLat(me.x, me.y), zoom: into ? Math.max(CLOSE, before) : before, duration: 700 });
  };
  return {
    step: (dt: number, following: boolean): void => {
      const now = me.indoors ?? null,
        inn = world.house() ?? world.mall();
      if (!plan) {
        if (inn) begin(inn.plan);
        return;
      }
      if (inn && inn.plan !== plan) {
        plan = inn.plan;
        void map.getSource<GeoJSONSource>("mall")?.setData(drawing(plan, toLngLat));
        void map.getSource<GeoJSONSource>("mall-ground")?.setData(ground(plan));
        show(
          "floors",
          plan.stories.map((s) => s.level),
        );
      }
      since += dt;
      if (now !== mine) {
        if ((now === null) !== (mine === null)) since = 0;
        mine = now;
        asked = null;
      } else if (see("floor") !== shown) {
        asked = see("floor");
        const c = map.getCenter(),
          to = asked === null || plan === world.mall()?.plan ? null : aside(plan, asked, ...toLocal(c.lng, c.lat));
        if (to) goes(...to);
      }
      if (following && close !== (mine !== null) && since > (mine === null ? SETTLE.out : SETTLE.in))
        zoom(mine !== null);
      const c = map.getCenter(),
        about =
          mine !== null || (see("map") !== "small" && map.getZoom() > NEAR && covers(plan, ...toLocal(c.lng, c.lat))),
        next = about ? (asked ?? mine ?? 0) : null;
      if (next !== shown) draw(next);
      mark.setOpacity(mine !== null && next !== mine ? "0.45" : "1");
    },
    dress: (to: Look): void => {
      look = to;
      if (plan)
        for (const l of layers(looks[to]))
          for (const [k, v] of Object.entries(l.paint ?? {})) map.setPaintProperty(l.id, k as never, v as never);
    },
    mine: (): void => {
      asked = null;
    },
    open: (): boolean => shown !== null,
    level: (): number => shown ?? 0,
    /** The house whose plan is on the map now. */
    plan: (): Plan | null => (shown === null ? null : plan),
  };
};
