import { among } from "../../base/city-styles/city.ts";
import limits from "../../base/idle-work/limits.json" with { type: "json" };
import fighters from "../../life/aircraft/fighters.json" with { type: "json" };
import { KINDS } from "../../life/aircraft/helicopter-kinds.ts";
import animals from "../../life/wildlife/wild.json" with { type: "json" };
import type { Sands } from "../../place/nature/beach/sand-areas.ts";
import { type TrailCells, trailsNear } from "../../place/sport/ski-slopes/trail-cells.ts";
import type { Slot } from "../command-wheel/slots.ts";

export type System = "flights" | "animals" | "trails" | "groomed" | "coast" | "sands" | "gardens";
type When = "now" | "soon";
interface Place {
  x: number;
  y: number;
}
export interface Situation {
  asked: (name: System) => boolean;
  here: Place;
  ahead: Place;
  look: (x: number, y: number) => number;
  wet: (x: number, y: number) => boolean;
  ground: () => boolean;
  style: string;
  needs: readonly string[];
  ride: string;
  wheel: readonly Pick<Slot, "set" | "found">[];
  month: number;
  snow: () => number;
  lift: number;
  tilt: number;
  past: boolean;
  jet: boolean;
  indoors: boolean;
  open: boolean;
  small: boolean;
  published: boolean;
  field: readonly [x: number, y: number];
  pads: readonly { at: readonly [x: number, y: number]; cities: readonly string[] }[];
  coast: Sands | null;
  trails: { [K in keyof TrailCells]: ReadonlySet<string> } | null;
}

const aircraft = new Set(KINDS.map((row) => row.says)),
  WATER = [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
const roams = (s: Situation): boolean => !s.indoors && s.open && !s.small;
const skates = (s: Situation): boolean =>
  s.ride === "skis" || s.ride === "inline" || s.wheel.some(({ set }) => set?.ride === "skis" || set?.ride === "inline");
const flies = (s: Situation): boolean =>
  s.jet ||
  s.lift > limits.cabinHeight ||
  s.wheel.some(({ set, found }) => set?.fly === "jet" || found?.some((make) => aircraft.has(make))) ||
  s.look(...s.field) < limits.airfieldNear ||
  fighters.some(([x, y]) => s.look(x, y) < limits.helipadNear) ||
  s.pads.some(({ at: [x, y], cities }) => among(cities, s.style) && s.look(x, y) < limits.helipadNear);
const byWild = (s: Situation): boolean =>
  [s.here, s.ahead].some(({ x, y }) =>
    WATER.some(([a, b]) => s.wet(x + a * limits.wildNear, y + b * limits.wildNear)),
  ) || animals.homes.some(({ at: [x, y], r }) => s.look(x, y) < r + limits.wildNear);
const groomedAt = (s: Situation): When | null => {
  if (skates(s)) return "now";
  if (!roams(s)) return null;
  const snowy = s.snow() > 0.35,
    summer = s.month >= 5 && s.month <= 10,
    cells = s.trails && (snowy ? s.trails.pistes : summer ? s.trails.rolls : null);
  if (cells && [s.here, s.ahead].some(({ x, y }) => trailsNear(cells, x, y, limits.pistesNear))) return "now";
  return !s.published && (snowy || summer) ? "soon" : null;
};

const ROWS: readonly { name: System; wanted: (s: Situation) => When | null }[] = [
  {
    name: "flights",
    wanted: (s) => {
      if (s.past) return null;
      if (flies(s)) return "now";
      return roams(s) && s.tilt > 0.55 ? "soon" : null;
    },
  },
  { name: "animals", wanted: (s) => (s.needs.includes("animals") || (roams(s) && byWild(s)) ? "now" : null) },
  { name: "trails", wanted: (s) => (roams(s) && s.published && !s.asked("groomed") && !skates(s) ? "now" : null) },
  { name: "groomed", wanted: groomedAt },
  { name: "coast", wanted: (s) => (roams(s) ? "now" : null) },
  {
    name: "sands",
    wanted: (s) =>
      roams(s) &&
      (s.coast?.beaches.some(({ x, y }) => s.look(x, y) < limits.beachNear) ||
        s.coast?.nets.some(([x, y]) => s.look(x, y) < limits.pistesNear))
        ? "now"
        : null,
  },
  { name: "gardens", wanted: (s) => (roams(s) && !s.ground() ? "now" : null) },
];

export const wanted = (s: Situation): [System, When][] =>
  ROWS.flatMap((row): [System, When][] => {
    const when = s.asked(row.name) ? null : row.wanted(s);
    return when ? [[row.name, when]] : [];
  });

export type Job = "trees" | "physics" | "city";
export const nextJob = ({
  asked,
  trees,
  physics,
}: {
  asked: (job: Exclude<Job, "city">) => boolean;
  trees: () => boolean;
  physics: boolean;
}): [Job, When | "urgent"] => {
  if (!asked("trees") && trees()) return ["trees", "urgent"];
  if (!asked("physics") && physics) return ["physics", "soon"];
  return ["city", "soon"];
};
