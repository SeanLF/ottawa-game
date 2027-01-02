import type { Geometry, Position } from "geojson";
import { toLngLat } from "../../../base/core/map-frame.ts";
import { drawing } from "../../../place/buildings/interiors/drawing.ts";
import type { Plan } from "../../../place/buildings/interiors/plan.ts";
import type { Sheet } from "../floor-viewer.ts";
import { type Spot, spotOf } from "./map-coordinates.ts";
import type { Floor, FloorShape } from "./map-painter.ts";

const ringsOf = (g: Geometry): Position[][] => {
  switch (g.type) {
    case "MultiPolygon":
      return g.coordinates.flat();
    case "Polygon":
      return g.coordinates;
    case "LineString":
      return [g.coordinates];
    case "Point":
      return [[g.coordinates]];
    default:
      return [];
  }
};
export const spot = (x: number, y: number): Spot => spotOf(...toLngLat(x, y));
const shapesOf = (plan: Plan): Map<number, FloorShape[]> => {
  const all = drawing(plan, (x, y) => {
    const at = spot(x, y);
    return [at.x, at.y];
  }).features.map(({ geometry, properties: { level, part, group, name, size } }) => ({
    level,
    shape: {
      part,
      group,
      name,
      size,
      closed: geometry.type.endsWith("Polygon"),
      rings: ringsOf(geometry).map((ring) => ring.map(([x, y]) => ({ x, y }))),
    },
  }));
  return new Map([...Map.groupBy(all, ({ level }) => level)].map(([level, list]) => [level, list.map((f) => f.shape)]));
};
export const plans = (changed: () => void): Sheet & { floor(): Floor | null } => {
  let outline: Spot[][] = [],
    levels = new Map<number, FloorShape[]>(),
    level: number | null = null;
  return {
    lay: (plan) => {
      outline = plan.outline.map((ring) => ring.map(([x, y]) => spot(x, y)));
      levels = shapesOf(plan);
      changed();
    },
    draw: (next) => {
      level = next;
      changed();
    },
    floor: () => (level === null ? null : { outline, shapes: levels.get(level) ?? [] }),
  };
};
