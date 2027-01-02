import type { FeatureCollection } from "geojson";
import type { Map as Chart, FilterSpecification, GeoJSONSource } from "maplibre-gl";
import { toLngLat } from "../../base/core/map-frame.ts";
import { drawing } from "../../place/buildings/interiors/drawing.ts";
import type { Plan } from "../../place/buildings/interiors/plan.ts";
import type { World } from "../browser-page/hud-mount.tsx";
import { storeys } from "./floor-viewer.ts";
import { FLOOR, floorLayers } from "./floorlook.ts";
import type { Seen } from "./map-interface.ts";
import type { Look } from "./map-style.ts";

const only = (part: string, level: number): FilterSpecification => [
  "all",
  ["==", ["get", "part"], part],
  ["==", ["get", "level"], level],
];
const EDGE = [
  [-180, -85],
  [180, -85],
  [180, 85],
  [-180, 85],
  [-180, -85],
];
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
export const floors = (
  map: Chart,
  world: World,
  mark: { setOpacity(much: string): unknown },
  goes: (x: number, y: number) => void,
  from?: Seen,
) => {
  let look: Look = "today",
    laid = false;
  const sheet = {
    lay: (p: Plan): void => {
      if (laid) {
        void map.getSource<GeoJSONSource>("mall")?.setData(drawing(p, toLngLat));
        void map.getSource<GeoJSONSource>("mall-ground")?.setData(ground(p));
        return;
      }
      laid = true;
      const first = map.getStyle().layers.find((l) => l.type === "symbol")?.id;
      map.addSource("mall", { type: "geojson", data: drawing(p, toLngLat), maxzoom: 20, tolerance: 0.05 });
      map.addSource("mall-ground", { type: "geojson", data: ground(p) });
      for (const l of floorLayers(look)) {
        map.addLayer(l, l.type === "symbol" ? undefined : first);
        map.setLayoutProperty(l.id, "visibility", "none");
      }
    },
    draw: (level: number | null): void => {
      for (const { id, part, on } of FLOOR) {
        if (level !== null && on === "plan") map.setFilter(id, only(part, level));
        map.setLayoutProperty(id, "visibility", level === null ? "none" : "visible");
      }
    },
  };
  return {
    ...storeys({ map, world, mark, goes, sheet, from }),
    dress: (to: Look): void => {
      look = to;
      if (laid)
        for (const l of floorLayers(to))
          for (const [k, v] of Object.entries(l.paint ?? {})) map.setPaintProperty(l.id, k as never, v as never);
    },
  };
};
