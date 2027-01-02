import { bodyAt, clearOf, farFromWalls, wallsNear } from "../base/core/body-collision.ts";
import { lanes } from "../place/buildings/interiors/doorway-lanes.ts";
import { type Plan, type Point, rules, type Segment } from "../place/buildings/interiors/plan.ts";
import { RAILS, type Rail, railingsOf } from "../place/buildings/interiors/railings.ts";
import { PULL } from "../play/player/leaps.ts";
import { jambsOf } from "./places.ts";

const DT = 1 / 120,
  SLIM = 0.42,
  BROW = 1.7,
  EDGE = 1.2,
  TURNS = 0.5,
  FOLLOW = 9,
  PACE = 3.2,
  AWAY = [0.5, 0.9],
  ALONG = [0.2, 0.5, 0.8],
  ON = 1.5,
  NEAR = 0.6,
  SHORT = 0.5,
  FREE = 1,
  SPARE = 0.05,
  DOWN = 1,
  MOST = 4;
type Walk = ReturnType<typeof rules> & Pick<ReturnType<typeof lanes>, "lane">;
export const walkOf = (plan: Plan): Walk => ({ ...rules(plan, jambsOf(plan)), lane: lanes(plan).lane });
export interface Him {
  x: number;
  y: number;
  eye: number;
  lift: number;
  hop: number;
  leap: number;
  fall: number;
}
export const stood = (x: number, y: number, eye: number): Him => ({ x, y, eye, lift: 0, hop: 0, leap: 0, fall: 0 });
export const jumped = (him: Him, high: number): Him => ({ ...him, hop: 0.001, leap: Math.sqrt(2 * PULL * high) });
export const moved = (walk: Walk, him: Him, [vx, vy]: Point): Him => {
  let { x, y, eye, lift, hop, leap, fall } = him;
  if (lift > 0) {
    fall -= PULL * DT;
    lift = Math.max(0, lift + fall * DT);
    if (!lift) fall = 0;
  }
  if (hop) {
    hop = Math.max(0, hop + leap * DT);
    leap -= PULL * DT;
  }
  const his = () => ({ eye, lift, hop, high: BROW }),
    free = (a: number, b: number): boolean => walk.lane(a, b, eye + lift) !== null || walk.may([x, y], [a, b], his());
  if (free(x + vx * DT, y)) x += vx * DT;
  if (free(x, y + vy * DT)) y += vy * DT;
  if (hop && lift > TURNS) {
    lift += hop;
    fall = leap;
    hop = leap = 0;
  }
  const held = walk.lane(x, y, eye + lift);
  [x, y] = held ? held.hold(x, y) : clearOf([walk], x, y, bodyAt(eye, lift + hop, BROW), SLIM);
  const floor = walk.lane(x, y, eye + lift)?.floor(x, y) ?? walk.footing(x, y, his()) ?? eye;
  if (lift > 0 || eye - floor > EDGE) {
    lift = Math.max(0, lift + eye - floor);
    eye = floor;
  } else eye += (floor - eye) * (1 - Math.exp(-FOLLOW * DT));
  return { x, y, eye, lift, hop, leap, fall };
};
const goes = (walk: Walk, him: Him, way: Point, seconds: number): Him => {
  for (let t = 0; t < seconds; t += DT) him = moved(walk, him, way);
  return him;
};
const sideOf = ([ax, ay, bx, by]: Segment, x: number, y: number): number =>
  ((x - ax) * (by - ay) - (y - ay) * (bx - ax)) / Math.hypot(bx - ax, by - ay);
export interface Try {
  kind: string;
  at: readonly [x: number, y: number, z: number];
  walked: boolean;
  open: boolean;
  ends: "landed" | "held" | "stopped";
  from: number;
  to: number;
  end: Him;
  free: boolean;
}
const freeFrom = (walk: Walk, him: Him): boolean =>
  Array.from({ length: 8 }, (_, k) => (k * Math.PI) / 4).some((a) => {
    const to = goes(walk, him, [Math.cos(a) * PACE, Math.sin(a) * PACE], 1);
    return Math.hypot(to.x - him.x, to.y - him.y) > FREE;
  });
const openAt = (walk: Walk, { eye }: Him, [x, y]: Point, [nx, ny]: Point, high: number): boolean =>
  [-SLIM, 0, SLIM].every((d) => {
    const [p, q] = [x + nx * d, y + ny * d];
    return (
      farFromWalls(wallsNear([walk], p, q, bodyAt(eye, high - SPARE, BROW)), p, q) > SLIM &&
      walk.may([x - nx * d, y - ny * d], [p, q], { eye, lift: 0, hop: high - SPARE, high: BROW })
    );
  });
const startAt = (walk: Walk, z: number, spots: readonly Point[]): Him | null => {
  for (const [x, y] of spots) {
    const floor = walk.ground(x, y, z),
      [p, q] = clearOf([walk], x, y, bodyAt(z, 0, BROW), SLIM);
    if (floor !== null && Math.abs(floor - z) < NEAR && Math.hypot(p - x, q - y) < 0.01) return stood(x, y, floor);
  }
  return null;
};
const leapt = (walk: Walk, from: Him, r: Rail, [vx, vy]: Point, top: number): { him: Him; held: boolean } => {
  const side = Math.sign(sideOf(r.line, from.x, from.y));
  let him = from,
    held = false;
  for (let t = 0; t < MOST && (him.hop || him.lift || t < 0.1); t += DT) {
    const past = sideOf(r.line, him.x, him.y) * side;
    held ||=
      him.eye + him.lift + him.hop > top &&
      past > 0 &&
      !walk.may([him.x, him.y], [him.x + vx * DT, him.y + vy * DT], { ...him, high: BROW });
    him = moved(walk, him, past < -SLIM ? [0, 0] : [vx, vy]);
  }
  return { him, held };
};
const tryAt = (walk: Walk, r: Rail, [u, side]: Point, high: number): Try[] => {
  const [ax, ay, bx, by] = r.line,
    long = Math.hypot(bx - ax, by - ay),
    n: Point = [((by - ay) / long) * side, (-(bx - ax) / long) * side],
    [x, y, z] = [ax + (bx - ax) * u, ay + (by - ay) * u, r.foot + r.rise * u],
    start = startAt(
      walk,
      z,
      AWAY.map((d): Point => [x + n[0] * d, y + n[1] * d]),
    );
  if (!start) return [];
  const way: Point = [-n[0] * PACE, -n[1] * PACE],
    over = (h: Him): boolean => sideOf(r.line, h.x, h.y) * side < 0 || start.eye - h.eye > DOWN,
    close = jumped(goes(walk, start, way, 0.2), high),
    { him, held } = leapt(walk, close, r, way, z + RAILS[r.kind].top),
    missed = held ? "held" : "stopped";
  return [
    {
      kind: r.kind,
      at: [x, y, z],
      walked: over(goes(walk, start, way, ON)),
      open: openAt(walk, start, [x, y], [-n[0], -n[1]], high),
      ends: over(him) ? "landed" : missed,
      from: start.eye,
      to: him.eye,
      end: him,
      free: freeFrom(walk, him),
    },
  ];
};
export const leapsIn = (plan: Plan, high: number): Try[] => {
  const walk = walkOf(plan);
  return railingsOf(plan)
    .filter(({ line: [ax, ay, bx, by] }) => Math.hypot(bx - ax, by - ay) > SHORT)
    .flatMap((r) => ALONG.flatMap((u) => [-1, 1].flatMap((side) => tryAt(walk, r, [u, side], high))));
};
