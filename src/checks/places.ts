import { bodyAt, farFromWalls, wallsNear } from "../core/room.ts";
import { gateOf, heightOf, partsOf, placed, planOf, type Stage } from "../inside/blueprint.ts";
import { escalator } from "../inside/escalators.ts";
import { fit, type Kit, laidOf, roundsOf, type Stuff, wallsOf } from "../inside/fittings.ts";
import { lanes } from "../inside/lanes.ts";
import { Mason } from "../inside/mason.ts";
import { type Plan, rules, type Segment } from "../inside/plan.ts";
import { railing, railingsOf } from "../inside/railings.ts";
import { raise } from "../inside/raise.ts";
import { Shell } from "../inside/shell.ts";
import { type Solid, solidsOf, rowsOf } from "../inside/solids.ts";
import {
  BODY,
  BROW,
  cellOf,
  GRAIN,
  type Made,
  type Place,
  type Round,
  type Spot,
  type Triangle,
  trianglesOf,
} from "./solids.ts";

const STEP = 0.4,
  POST = 0.68,
  WAYS = [
    [GRAIN, 0],
    [-GRAIN, 0],
    [0, GRAIN],
    [0, -GRAIN],
  ],
  STUFFS = [
    "stone",
    "vault",
    "trim",
    "marble",
    "carpet",
    "wood",
    "metal",
    "cloth",
    "moss",
    "ruby",
    "paint",
    "glow",
    "glass",
    "frost",
  ] satisfies Stuff[];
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
const kitOf = (): Kit => Object.fromEntries(STUFFS.map((k) => [k, new Mason()])) as Kit;
const drawnIn = (kit: Kit): Triangle[] => Object.values(kit).flatMap(trianglesOf);

const jambsOf = (plan: Plan): Record<number, Segment[]> =>
  Object.fromEntries(
    plan.stories.map((s) => [s.level, lanes({ ...plan, doors: plan.doors.filter((d) => d.level === s.level) }).inner]),
  );

const solidsIn = (h: Stage, plan: Plan, things: ReturnType<typeof laidOf>): Place["solids"] => {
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
    }),
    fitted = plan.stories.flatMap((s) =>
      things.flatMap((t) =>
        wallsOf([t], s.level).map(
          (line): Solid => ({ kind: t.kind, line, foot: s.floor - h.street, tall: s.ceiling - s.floor }),
        ),
      ),
    );
  return [...built, ...fitted];
};
const madeIn = (h: Stage, things: ReturnType<typeof laidOf>): Made[] => {
  const house = kitOf();
  for (const part of partsOf(h)) Array.from(raise(house, part, []));
  return [
    { what: "house", drawn: drawnIn(house) },
    ...things.map((t): Made => {
      const kit = kitOf();
      fit(kit, t, heightOf(h, t.level) + t.up + (t.kind === "lantern" ? (t.size[2] ?? 4) : 0));
      return { what: t.kind, drawn: drawnIn(kit), elsewhere: t.kind === "revolving" };
    }),
  ];
};
const filledBy = (rounds: readonly Round[]): Set<number> => {
  const cells = new Set<number>();
  for (const { at, r, foot } of rounds) {
    const wide = r + BODY;
    for (let i = Math.ceil((at[0] - wide) / GRAIN); i * GRAIN < at[0] + wide; i += 1)
      for (let j = Math.ceil((at[1] - wide) / GRAIN); j * GRAIN < at[1] + wide; j += 1)
        if (Math.hypot(i * GRAIN - at[0], j * GRAIN - at[1]) < wide) cells.add(cellOf(i * GRAIN, j * GRAIN, foot));
  }
  return cells;
};
const reachedIn = (h: Stage, solids: Place["solids"], rounds: readonly Round[], ground: Ground): Set<number> => {
  const { lift } = h,
    walls = { edges: rowsOf(solids) },
    around: number[] = [],
    filled = filledBy(rounds);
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
    solids = solidsIn(h, plan, things),
    rounds: Round[] = [
      ...roundsOf(things).map(({ level, at, r }) => ({ at, r, foot: heightOf(h, level) })),
      ...h.columns.flatMap((c) =>
        c.at.map(([x, y]) => ({ at: [x, y] as [number, number], r: c.thick * POST, foot: heightOf(h, c.level) })),
      ),
    ],
    ground: Ground = (x, y, z) => {
      const floor = walk.ground(...page([x, y]), z + h.street);
      return floor === null ? null : floor - h.street;
    };
  return {
    hall: h.id,
    solids,
    rounds,
    made: madeIn(h, things),
    floors: h.levels.map((l) => l.z),
    stands: (x, y, z) => ground(x, y, z) !== null,
    reached: reachedIn(h, solids, rounds, ground),
  };
};
export const railedPlace = (plan: Plan): Place => {
  const shells = { steps: new Shell(), frame: new Shell(), glass: new Shell() },
    look = { garden: false, wood: [1, 1, 1], rail: [1, 1, 1] } satisfies Parameters<typeof escalator>[3],
    walk = rules(plan);
  for (const r of plan.ramps) escalator(shells, plan, r, look);
  for (const r of railingsOf(plan)) if (r.kind !== "escalator") railing(shells, r, [1, 1, 1]);
  return {
    hall: "mall",
    solids: solidsOf(plan).filter((s) => s.kind.endsWith("railing")),
    rounds: [],
    made: [{ what: "railings", drawn: [shells.frame, shells.glass].flatMap(trianglesOf) }],
    floors: [],
    stands: (x, y, z) => walk.ground(x, y, z) !== null,
    reached: new Set(),
  };
};
