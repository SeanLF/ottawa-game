import { bodyAt, farFromWalls, wallsNear } from "../base/core/body-collision.ts";
import { nearestIn, type Outlined } from "../base/core/outline-collision.ts";
import { gateOf, heightOf, partsOf, placed, planOf, type Stage } from "../place/buildings/interiors/blueprint.ts";
import { stall } from "../place/buildings/interiors/court.ts";
import { doorway } from "../place/buildings/interiors/doorway.ts";
import { lanes, spotOf } from "../place/buildings/interiors/doorway-lanes.ts";
import { escalator } from "../place/buildings/interiors/escalators.ts";
import { fit, footOf, type Kit, kitOf, laidOf } from "../place/buildings/interiors/fittings.ts";
import { glazed, headed, joined, outward, standing } from "../place/buildings/interiors/fronts.ts";
import { hallStands } from "../place/buildings/interiors/furniture-collision.ts";
import { type Plan, type Point, rules, type Segment } from "../place/buildings/interiors/plan.ts";
import { railing, railingsOf } from "../place/buildings/interiors/railings.ts";
import { rowsOf, type Solid, solidsOf } from "../place/buildings/interiors/solids.ts";
import { lookOf, styleOf } from "../place/buildings/interiors/style.ts";
import { tiled } from "../place/buildings/interiors/tiles.ts";
import { Shell, type Tint } from "../place/buildings/interiors/triangle-buffer.ts";
import { raise } from "../place/buildings/interiors/wall-geometry.ts";
import { BODY, BROW, cellOf, GRAIN, type Made, type Place, type Spot, type Triangle, trianglesOf } from "./solids.ts";

const STEP = 0.4,
  WAYS = [
    [GRAIN, 0],
    [-GRAIN, 0],
    [0, GRAIN],
    [0, -GRAIN],
  ];
type Ground = (x: number, y: number, z: number) => number | null;
type Free = (x: number, y: number, z: number) => boolean;
const flood = (seeds: readonly Spot[], ground: Ground, free: Free): Set<number> => {
  const seen = new Set<number>(),
    known = new Set<number>(),
    open = [...seeds];
  for (let at = open.pop(); at; at = open.pop())
    for (const [dx, dy] of WAYS) {
      const [x, y] = [at[0] + dx, at[1] + dy],
        key = cellOf(x, y, at[2]);
      if (known.has(key)) continue;
      known.add(key);
      const z = ground(x, y, at[2]);
      if (z === null || Math.abs(z - at[2]) > STEP || !free(x, y, z)) continue;
      seen.add(cellOf(x, y, z));
      open.push([x, y, z]);
    }
  return seen;
};
const drawnIn = (kit: Kit | Record<string, Shell>): Triangle[] => Object.values(kit).flatMap(trianglesOf);

export const jambsOf = (plan: Plan): Record<number, Segment[]> =>
  Object.fromEntries(
    plan.stories.map((s) => [s.level, lanes({ ...plan, doors: plan.doors.filter((d) => d.level === s.level) }).inner]),
  );

const solidsIn = (h: Stage, plan: Plan): Place["solids"] => {
  const { own } = placed(h),
    { lift } = h,
    gates = lift ? lift.stops.map((_, k) => gateOf(lift, k as 0 | 1)) : [],
    built = solidsOf(plan, jambsOf(plan)).map((s) => {
      const line: Segment = [...own(s.line[0], s.line[1]), ...own(s.line[2], s.line[3])];
      return {
        ...s,
        line,
        foot: s.foot - h.street,
        elsewhere: gates.some((g) => g.every((v, k) => Math.abs(v - line[k]) < 0.01)),
      };
    });
  return built;
};
const madeIn = (h: Stage, things: ReturnType<typeof laidOf>): Made[] => {
  const house = kitOf();
  for (const part of partsOf(h)) Array.from(raise(house, part));
  return [
    { what: "house", drawn: drawnIn(house) },
    ...things.map((t): Made => {
      const kit = kitOf();
      fit(kit, t, heightOf(h, t.level) + footOf(t));
      return { what: t.kind, drawn: drawnIn(kit), elsewhere: t.kind === "revolving" };
    }),
  ];
};
const AS_DRAWN = { page: (at: Point): Point => at, turn: (degrees: number): number => (degrees * Math.PI) / 180 };
const outlinesIn = (h: Stage): Outlined[] => {
  const place = { ...AS_DRAWN, foot: (level: number): number => heightOf(h, level) };
  return hallStands(h, laidOf(h), place).flatMap(({ outline }) => outline ?? []);
};
const filledBy = (outlines: readonly Outlined[]): Set<number> => {
  const cells = new Set<number>(),
    fill = ([x, y]: Point, foot: number, wide: number, held: Free): void => {
      for (let i = Math.ceil((x - wide) / GRAIN); i * GRAIN < x + wide; i += 1)
        for (let j = Math.ceil((y - wide) / GRAIN); j * GRAIN < y + wide; j += 1)
          if (held(i * GRAIN, j * GRAIN, foot)) cells.add(cellOf(i * GRAIN, j * GRAIN, foot));
    };
  for (const one of outlines)
    fill([one.x, one.y], one.base, one.reach + BODY, (x, y) => nearestIn(one, x, y).far < BODY);
  return cells;
};
const reachedIn = (h: Stage, solids: Place["solids"], outlines: readonly Outlined[], ground: Ground): Set<number> => {
  const { lift } = h,
    walls = { edges: rowsOf(solids) },
    around: number[] = [],
    filled = filledBy(outlines);
  return flood(
    [
      [0, h.door.thick + 1, heightOf(h, h.door.level)],
      ...(lift?.stops ?? []).map((s): Spot => [s.at[0] + (lift?.half ?? 0) + 1, s.at[1], heightOf(h, s.level)]),
    ],
    ground,
    (x, y, z) =>
      !filled.has(cellOf(x, y, z)) && farFromWalls(wallsNear([walls], x, y, bodyAt(z, 0, BROW), around), x, y) > BODY,
  );
};
export const hallPlace = (h: Stage): Place => {
  const things = laidOf(h),
    plan = planOf(h),
    { page } = placed(h),
    walk = rules(plan),
    solids = solidsIn(h, plan),
    outlines = outlinesIn(h),
    ground: Ground = (x, y, z) => {
      const floor = walk.ground(...page([x, y]), z + h.street);
      return floor === null ? null : floor - h.street;
    };
  return {
    hall: h.id,
    solids,
    outlines,
    made: madeIn(h, things),
    floors: h.levels.map((l) => l.z),
    stands: (x, y, z) => ground(x, y, z) !== null,
    reached: reachedIn(h, solids, outlines, ground),
  };
};
const PLAIN = { garden: false, wood: [1, 1, 1], rail: [1, 1, 1] } satisfies Parameters<typeof escalator>[3],
  WHITE: Tint = [1, 1, 1];
const shellsOf = () => ({
  steps: new Shell(),
  tile: new Shell(),
  wall: new Shell(),
  glaze: new Shell(),
  mirror: new Shell(),
  frame: new Shell(),
  glass: new Shell(),
});
type Shells = ReturnType<typeof shellsOf>;
const roomDrawn = (
  walls: Shells,
  fronts: Shells,
  s: Plan["stories"][number],
  r: Plan["stories"][number]["rooms"][number],
  stand: ReturnType<typeof standing>,
): void => {
  const look = lookOf(styleOf("today"), r),
    { front } = look;
  if (r.fitted) tiled(r, r.fitted, s, look, WHITE, walls);
  else for (const w of r.solid) stand(w, WHITE);
  if (!stall(r)) for (const w of r.glass) glazed(fronts, w, s.floor, front);
  for (const w of r.front) headed(fronts.frame, w, s, { front, out: outward(r, w), face: WHITE });
};
const mallDrawn = (plan: Plan): Record<"walls" | "fronts" | "railings", Triangle[]> => {
  const [walls, fronts, rails] = [shellsOf(), shellsOf(), shellsOf()],
    gates = lanes(plan);
  for (const s of plan.stories) {
    const stand = standing(s, gates, walls.wall);
    for (const w of [...joined(s, gates), ...s.rooms.filter((r) => r.shut).flatMap((r) => r.front)]) stand(w, WHITE);
    for (const r of s.rooms.filter((r) => !r.shut)) roomDrawn(walls, fronts, s, r, stand);
    for (const l of gates.all.filter((l) => l.door.level === s.level))
      doorway(l, s, walls, { floor: WHITE, soft: WHITE, dark: WHITE, stone: WHITE });
  }
  for (const r of plan.ramps) escalator(rails, plan, r, PLAIN);
  for (const r of railingsOf(plan)) if (r.kind !== "escalator") railing(rails, r, WHITE);
  return { walls: drawnIn(walls), fronts: drawnIn(fronts), railings: [rails.frame, rails.glass].flatMap(trianglesOf) };
};
const floodIn = (plan: Plan, solids: readonly Solid[], ground: Ground): Set<number> => {
  const walls = { edges: rowsOf(solids) },
    around: number[] = [];
  return flood(
    plan.doors.map(
      (d): Spot => [...spotOf(d, 0, -d.run - 1), plan.stories.find((s) => s.level === d.level)?.floor ?? 0],
    ),
    ground,
    (x, y, z) => farFromWalls(wallsNear([walls], x, y, bodyAt(z, 0, BROW), around), x, y) > BODY,
  );
};
export const mallPlace = (plan: Plan): Place => {
  const { ground } = rules(plan),
    drawn = mallDrawn(plan),
    solids = solidsOf(plan, jambsOf(plan));
  return {
    hall: "mall",
    solids,
    outlines: [],
    made: Object.entries(drawn).map(([what, all]) => ({ what, drawn: all })),
    floors: plan.stories.map((s) => s.floor),
    stands: (x, y, z) => ground(x, y, z) !== null,
    reached: floodIn(plan, solids, ground),
  };
};
export const railedPlace = (plan: Plan): Place => {
  const all = mallPlace(plan);
  return {
    ...all,
    solids: all.solids.filter((s) => s.kind.endsWith("railing")),
    made: all.made.filter((m) => m.what === "railings"),
    floors: [],
  };
};
