import { drawnSteps, pieces } from "../core/rail.ts";
import type { Plan, Point, Ramp, Segment } from "./plan.ts";
import { RAILS, railingsOf } from "./railings.ts";

export interface Solid {
  kind: string;
  line: Segment;
  foot: number;
  tall: number;
}
const STEPS = 9,
  JAMB = 3,
  WELL = 2.4,
  HEAD = 2.1,
  FROM = 0.3;
export const along = (r: Ramp, x: number, y: number) => {
  const dx = r.high[0] - r.low[0],
    dy = r.high[1] - r.low[1],
    long = Math.hypot(dx, dy),
    ux = dx / long,
    uy = dy / long,
    a = x - r.low[0],
    b = y - r.low[1];
  return { u: (a * ux + b * uy) / long, side: a * uy - b * ux, long, ux, uy };
};

export const rowsOf = (all: readonly Pick<Solid, "line" | "foot" | "tall">[]): Float32Array =>
  Float32Array.from(all.flatMap(({ line, foot, tall }) => [...line, FROM, tall, foot, 0]));

export const riseOn = (plan: Plan, { levels }: Ramp, u: number): number => {
  const [a, b] = levels.map((level) => plan.stories.find((s) => s.level === level)?.floor ?? 0);
  return a + (b - a) * Math.max(0, Math.min(1, u));
};
const rampSolids = (plan: Plan, r: Ramp): Solid[] => {
  const { long, ux, uy } = along(r, 0, 0),
    half = r.half ?? plan.half,
    spot = (u: number, side: number): Point => [
      r.low[0] + ux * u * long + uy * side,
      r.low[1] + uy * u * long - ux * side,
    ],
    across = (u: number): Segment => [...spot(u, -half), ...spot(u, half)],
    foot = riseOn(plan, r, 0),
    under = r.block ? 1 : Math.min(1, HEAD / (riseOn(plan, r, 1) - foot)),
    sides = [-half, half].flatMap((s) =>
      Array.from({ length: STEPS }, (_, k) => ({
        u: k / STEPS,
        line: [...spot(k / STEPS, s), ...spot((k + 1) / STEPS, s)] as Segment,
      })),
    );
  const well = sides.map(
      ({ u, line }): Solid => ({ kind: "stairwell", line, foot: riseOn(plan, r, u + 0.5 / STEPS), tall: WELL }),
    ),
    below = sides
      .filter(({ u }) => u < under)
      .map(({ u, line }): Solid => ({ kind: "under stairs", line, foot, tall: riseOn(plan, r, u) - foot }));
  return [
    ...(r.still ? [] : [{ kind: "under escalator", line: across(0.5), foot, tall: 1.9 }]),
    ...(r.still && !r.rail ? well : []),
    ...(r.free ? [...below, { kind: "under stairs", line: across(under), foot, tall: HEAD - 0.6 }] : []),
  ];
};
export const solidsOf = (plan: Plan, jambs: Record<number, Segment[]> = {}): Solid[] => [
  ...plan.stories.flatMap((s): Solid[] => {
    const upTo = (kind: string, lines: readonly Segment[], tall = s.ceiling - s.floor): Solid[] =>
      lines.map((line) => ({ kind, line, foot: s.floor, tall: s.low?.get(line) ?? tall }));
    return [
      ...upTo("wall", s.walls),
      ...upTo("door jamb", jambs[s.level] ?? [], JAMB),
      ...s.rooms.flatMap((r) =>
        r.shut
          ? upTo("shut front", r.front)
          : [...upTo("wall", r.solid), ...upTo("glass", r.glass), ...upTo("fitted", r.fitted?.holds ?? [])],
      ),
    ];
  }),
  ...railingsOf(plan).flatMap((r) => {
    const { top, under } = RAILS[r.kind];
    return pieces(r, drawnSteps(r)).map(
      ({ line, foot }): Solid => ({ kind: `${r.kind} railing`, line, foot: foot - under, tall: top + under }),
    );
  }),
  ...plan.ramps.flatMap((r) => rampSolids(plan, r)),
];
