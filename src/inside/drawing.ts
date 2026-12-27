import type { Feature, FeatureCollection, Geometry, Position } from "geojson";
import sizes from "./doors.json" with { type: "json" };
import { openOf, spotOf } from "./lanes.ts";
import type { Plan, Plate, Point } from "./plan.ts";

type Part = "hall" | "room" | "stairs" | "door" | "name";
export interface About {
  level: number;
  part: Part;
  group: string;
  name: string;
  size: number;
}
type Place = (x: number, y: number) => [number, number];
export const WASHROOMS = "Washrooms";
/** A shopping centre as map features, every one with the level it belongs to. */
export const drawing = (plan: Plan, place: Place): FeatureCollection<Geometry, About> => {
  const features: Feature<Geometry, About>[] = [],
    ring = (r: readonly Point[]): Position[] => [...r, r[0]].map(([x, y]) => place(x, y)),
    shape = (p: Plate): Position[][] => [ring(p.outer), ...p.holes.map(ring)];
  const add = (geometry: Geometry, level: number, part: Part, group = "", name = "", size = 0) => {
    features.push({ type: "Feature", geometry, properties: { level, part, group, name, size } });
  };
  for (const s of plan.stories) {
    for (const p of s.plates) add({ type: "Polygon", coordinates: shape(p) }, s.level, "hall");
    for (const r of s.rooms) {
      const group = r.shut && r.group !== "toilets" ? "back" : r.group,
        name = r.group === "toilets" ? WASHROOMS : r.shut ? "" : r.name;
      add({ type: "MultiPolygon", coordinates: r.floor.map(shape) }, s.level, "room", group);
      if (name) add({ type: "Point", coordinates: place(...r.at) }, s.level, "name", group, name, r.area);
    }
    for (const r of plan.ramps)
      if (r.levels.includes(s.level))
        add({ type: "LineString", coordinates: [place(...r.low), place(...r.high)] }, s.level, "stairs");
  }
  for (const d of plan.doors) {
    const open = openOf(d);
    add(
      {
        type: "Polygon",
        coordinates: [
          ring([
            spotOf(d, -open, sizes.front),
            spotOf(d, open, sizes.front),
            spotOf(d, open, -d.run),
            spotOf(d, -open, -d.run),
          ]),
        ],
      },
      d.level,
      "hall",
    );
    add(
      {
        type: "LineString",
        coordinates: [place(...spotOf(d, -open, sizes.front)), place(...spotOf(d, open, sizes.front))],
      },
      d.level,
      "door",
      "",
      d.to,
    );
  }
  return { type: "FeatureCollection", features };
};
const crossings = (ring: readonly Point[], x: number, y: number): number =>
  ring.reduce((n, [ax, ay], k) => {
    const [bx, by] = ring[(k + 1) % ring.length];
    return n + (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? 1 : 0);
  }, 0);
/** The middle of the room that is nearest to a place on a floor, or nothing when that place lies on the floor itself. */
export const aside = (plan: Pick<Plan, "stories">, level: number, x: number, y: number): Point | null => {
  const story = plan.stories.find((s) => s.level === level);
  if (!story || story.plates.some((p) => crossings(p.outer, x, y) % 2 === 1)) return null;
  const far = ([a, b]: Point): number => Math.hypot(a - x, b - y);
  return story.rooms.map((r) => r.at).sort((a, b) => far(a) - far(b))[0] ?? null;
};
export const covers = (plan: Plan, x: number, y: number): boolean =>
  plan.outline.some((r) => crossings(r, x, y) % 2 === 1);
