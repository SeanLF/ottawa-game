import type { FeatureCollection } from "geojson";
import type { Map as Chart, GeoJSONSource, PointLike } from "maplibre-gl";
import { toLngLat } from "../frame";
import { photoColour } from "./look";

export interface Street { o: [number, number]; d: [number, number]; l: number; w: number }
export type Paints = Map<string, { userData: { street?: Street } }>;
export interface Spot { x: number; y: number }

const along = ({ o, d, w }: Street, l: number): [number, number] => [o[0] + d[0] * l - d[1] * w / 2, o[1] + d[1] * l + d[0] * w / 2];
export const nearestOn = (ax: number, ay: number, bx: number, by: number, x: number, y: number): Spot => {
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return { x: ax + dx * t, y: ay + dy * t };
};
export const photoStreets = (map: Chart, paints: Paints) => {
  let shown: unknown[] = [];
  const streets = () => [...paints.values()].flatMap((p) => p.userData.street ?? []);
  const shape = (): FeatureCollection => ({ type: "FeatureCollection", features: streets().map((s) => ({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [toLngLat(...along(s, 0)), toLngLat(...along(s, s.l))] } })) });
  const draw = () => {
    const source = map.getSource<GeoJSONSource>("photos"), now = [...paints.values()];
    if (!source || (now.length === shown.length && now.every((p, k) => p === shown[k]))) return;
    shown = now;
    source.setData(shape());
  };
  map.on("style.load", () => {
    map.addSource("photos", { type: "geojson", data: shape() });
    map.addLayer({ id: "photos", type: "line", source: "photos", layout: { "line-cap": "round" }, paint: { "line-color": photoColour, "line-opacity": 0.75, "line-width": ["interpolate", ["linear"], ["zoom"], 12, 2.5, 15, 4, 18, 9] } }, map.getStyle().layers.find((l) => l.type === "symbol")?.id);
    shown = [...paints.values()];
  });
  const near = (x: number, y: number, reach: number): Spot | null => {
    let best: Spot | null = null, least = reach;
    for (const s of streets()) {
      const p = nearestOn(...along(s, 0), ...along(s, s.l), x, y), far = Math.hypot(p.x - x, p.y - y);
      if (far < least) [best, least] = [p, far];
    }
    return best;
  };
  return { draw, near };
};
