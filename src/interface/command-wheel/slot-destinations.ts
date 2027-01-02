import type { State } from "../../base/core/world-state-schema.ts";
import gates from "../../life/aircraft/gates.json" with { type: "json" };
import decorated from "../../life/traffic/decorated-cars.json" with { type: "json" };
import { BERTHS } from "../../place/buildings/emergency-stations/stations.ts";
import { POSTS, table } from "../../play/police/posts.ts";
import type { Slot } from "./slots.ts";

type At = readonly [number, number];
const [west, south, east, north] = decorated.box;
const AREAS = [
  { model: decorated.id, styles: decorated.styles, at: [(west + east) / 2, (south + north) / 2] as const },
];
const PARKED = [
  ...gates.map(({ model, x, y }) => ({ model, at: [x, y] as const })),
  ...BERTHS.map(({ car, x, y }) => ({ model: car.model, at: [x, y] as const })),
  ...POSTS.filter((p) => p.kind === "car" && !p.dream).map(({ dress, x, y }) => ({
    model: table.cars[dress].model,
    at: [x, y] as const,
  })),
];

export const placeOf = (
  { at, found }: Pick<Slot, "at" | "found">,
  from: { x: number; y: number },
  style: State["style"],
): At | null => {
  if (at || !found) return at ?? null;
  const far = ([x, y]: At): number => Math.hypot(x - from.x, y - from.y),
    spots = [...PARKED, ...AREAS.filter((a) => a.styles.includes(style))].filter((s) => found.includes(s.model));
  return spots.map((s) => s.at).sort((a, b) => far(a) - far(b))[0] ?? null;
};
