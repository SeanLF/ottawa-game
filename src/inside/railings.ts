import { openOf, spotOf, walledAt } from "./doorline.ts";
import type { Door, Plan, Point, Ramp, Segment } from "./plan.ts";
import rows from "./rails.json" with { type: "json" };
import type { Shell, Tint } from "./shell.ts";

export type RailKind = keyof typeof rows.kinds;
export interface Rail {
  kind: RailKind;
  line: Segment;
  foot: number;
  rise: number;
}
export const RAILS = rows.kinds;

const floorOf = (plan: Plan, level: number): number => plan.stories.find((s) => s.level === level)?.floor ?? 0;
const kindOf = (r: Ramp): RailKind | null => r.rail ?? (r.still ? null : "escalator");
export const rampRail = (plan: Plan, r: Ramp, side: number): Rail | null => {
  const kind = kindOf(r),
    [ax, ay] = r.low,
    [bx, by] = r.high,
    long = Math.hypot(bx - ax, by - ay),
    nx = ((by - ay) / long) * side,
    ny = (-(bx - ax) / long) * side,
    foot = floorOf(plan, r.levels[0]) + (r.lift ?? 0);
  return (
    kind && {
      kind,
      line: [ax + nx, ay + ny, bx + nx, by + ny],
      foot,
      rise: floorOf(plan, r.levels[1]) - foot,
    }
  );
};
export const doorRail = (d: Door, floor: number, side: -1 | 1): Rail => ({
  kind: "door",
  line: [...spotOf(d, side * openOf(d), 0), ...spotOf(d, side * openOf(d), -d.run)],
  foot: Math.max(floor, d.street),
  rise: Math.min(0, floor - d.street),
});
export const storyRails = ({ rails, railed, floor }: Pick<Plan["stories"][number], "rails" | "railed" | "floor">) =>
  rails.map((line, k): Rail => ({ kind: railed?.[k] ?? "glass", line, foot: floor, rise: 0 }));
export const railingsOf = (plan: Plan): Rail[] => [
  ...plan.stories.flatMap(storyRails),
  ...plan.ramps.flatMap((r) => [-1, 1].flatMap((s) => rampRail(plan, r, s * (r.half ?? plan.half)) ?? [])),
  ...plan.doors.flatMap((d) => {
    const floor = floorOf(plan, d.level);
    return walledAt(d, floor) ? [doorRail(d, floor, -1), doorRail(d, floor, 1)] : [];
  }),
];

export const pieces = ({ line: [ax, ay, bx, by], foot, rise }: Rail, many: number): { line: Segment; foot: number }[] =>
  Array.from({ length: many }, (_, k) => {
    const [u, v] = [k / many, (k + 1) / many];
    return {
      line: [ax + (bx - ax) * u, ay + (by - ay) * u, ax + (bx - ax) * v, ay + (by - ay) * v],
      foot: foot + (rise * (u + v)) / 2,
    };
  });
export const drawnSteps = ({ rise }: Rail): number => Math.max(1, Math.ceil(Math.abs(rise) / rows.step));
export const guardsOf = (all: readonly Rail[]): { line: Segment; foot: number; tall: number }[] =>
  all.flatMap((r) => pieces(r, r.rise ? rows.bodies.steps : 1).map((p) => ({ ...p, tall: rows.bodies.tall })));

const crossing = ([ax, ay, bx, by]: Segment, [cx, cy, dx, dy]: Segment): number | null => {
  const vx = bx - ax,
    vy = by - ay,
    wx = dx - cx,
    wy = dy - cy,
    cross = vx * wy - vy * wx;
  if (Math.abs(cross) < 1e-9) return null;
  const t = ((cx - ax) * wy - (cy - ay) * wx) / cross,
    u = ((cx - ax) * vy - (cy - ay) * vx) / cross;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? u : null;
};
export type Along = readonly [x: number, y: number, z: number];
export const unrailed = (
  all: readonly Rail[],
  ground: (x: number, y: number, z: number) => number | null,
  from: Along,
  [bx, by]: Point,
  end: number | null,
): boolean => {
  const [ax, ay] = from,
    many = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / rows.bodies.stride));
  let [x, y, z] = from;
  for (let k = 1; k <= many; k += 1) {
    const p = ax + ((bx - ax) * k) / many,
      q = ay + ((by - ay) * k) / many;
    for (const { line, foot, rise } of all) {
      const u = crossing([x, y, p, q], line);
      if (u !== null && Math.abs(foot + rise * u - z) < rows.bodies.reach) return false;
    }
    [x, y] = [p, q];
    z = ground(x, y, z) ?? z;
  }
  return end === null || Math.abs(end - z) < 0.5;
};

export const railing = (
  { glass, frame }: Record<"glass" | "frame", Shell>,
  { kind, line, foot, rise }: Rail,
  tint: Tint,
  thick = RAILS[kind].thick,
): void => {
  const [ax, ay, bx, by] = line,
    row = RAILS[kind];
  glass.quad(
    [
      [ax, ay, foot + row.foot],
      [bx, by, foot + rise + row.foot],
      [bx, by, foot + rise + row.rail],
      [ax, ay, foot + row.rail],
    ],
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    [1, 1, 1],
  );
  frame.box(line, foot + row.rail, foot + row.top, thick, tint, 0, 1, rise);
};
