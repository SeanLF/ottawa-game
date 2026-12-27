import type { Berth } from "../rides/aside.ts";
import type { Arms } from "./arms.ts";
import type { Team } from "../rides/gangline.ts";
import type { Knock } from "../rides/knock.ts";
import type { Footing, Ground, Need } from "../rides/needs.ts";
import { rate, shaky, shove, type Stroke } from "../rides/stroke.ts";
import { drive, type Engine } from "./drive.ts";
import table from "./rides.json" with { type: "json" };

export type Feet = typeof table.walk;
export interface Limit {
  wobble: number;
  throw: number;
  shake: number;
  rate: number;
  skid: number;
  down: number;
}
export interface Assist {
  push: number;
  until: number;
  fade: number;
}
/** How sharp it bends with the stick fully over: the radius in metres at cruise and in a hurry. The pace in the bend follows from it. */
interface Tight {
  cruise: number;
  hurry: number;
}
/** What brake and stick together do: the grip that is left, and how fast the back comes round, in rad/s. */
interface Drift {
  grip: number;
  spin: number;
}
export interface Wheels {
  label: string /** Not built yet in the 1890s. */;
  later?: true /** What it is in the 1890s. */;
  then?: { model: string; paint: string } /** Nobody owns one: he takes it from the street. */;
  found?: boolean /** It drives as a car does and not as a bike. */;
  engine?: Engine /** However steep it is, he still gathers way up to this speed, with at least this push. */;
  climbs?: { at: number; push: number } /** Forward twice whips it up, as the run button does. */;
  whip?: true /** How the ones he can take differ from each other: a loaded wagon pulls away more slowly than a buggy. */;
  models?: Record<string, Partial<Wheels>> /** An engine turns it, but it rides as a bike does. */;
  motor?: true /** What he can hold on it: something for one hand while the other stays on the bar or the reins, or a gun out of the window on his side. */;
  arms?: Arms;
  draw: string;
  shot: string;
  model?: string;
  paint?: string;
  cruise: number;
  hurry: number;
  push: number;
  brake: number;
  roll: number;
  drag: number;
  lean: number;
  settle: number;
  tight: number;
  pivot: number;
  grip: number;
  keep: number;
  slope: number;
  hop: number;
  wide: number;
  long: number;
  crowd: number;
  hover: number;
  follow: number;
  floats: boolean;
  leap: number;
  back: number;
  carve: number;
  limit?: Limit;
  assist?: Assist;
  knock: Knock;
  dread: number;
  berth?: Berth;
  needs?: Need[] /** The only ground it runs on. Off it he is on foot. */;
  ground?: Ground /** How fast he walks in them beside the ice, with covers on the blades. */;
  guards?: Pick<Feet, "cruise" | "hurry">;
  stroke?: Stroke;
  team?: Team;
  quiet?: number;
  bend?: Tight;
  drift?: Drift /** What changes on setts. */;
  rough?: Partial<Wheels>;
}
export type Ride = keyof typeof table;
export type Vehicle = Exclude<Ride, "walk">;
export const rows: { walk: Feet } & Record<Vehicle, Wheels> = table as { walk: Feet } & Record<Vehicle, Wheels>;
const setts = new Map<Vehicle, Wheels>(
  (Object.entries(rows) as [Vehicle, Wheels][]).flatMap(([id, row]) =>
    row.rough ? [[id, { ...row, ...row.rough }]] : [],
  ),
);
const kinds = new Map(
  (Object.values(rows) as Wheels[]).flatMap(({ models, ...row }) =>
    Object.entries(models ?? {}).map(([id, own]): [string, Wheels] => [id, { ...row, ...own }]),
  ),
);
/** Wheels are slower on setts. A sleigh pulls as the wagon does that it was before the snow. */
export const rowOn = (ride: Vehicle, on: Footing | null, model?: string): Wheels =>
  (on === "rough" && setts.get(ride)) ||
  (model !== undefined && rows[ride].models && kinds.get(model.replace(/-snow$/, ""))) ||
  rows[ride];
export const vehicles = (Object.keys(table) as Ride[]).filter((r): r is Vehicle => r !== "walk");
/** What stands in the menus and on the wheel: everything he need not take from somebody. */
export const owned = (id: string): boolean => !(id in rows) || !("found" in rows[id as Ride]);
export const STEP = 1 / 120,
  G = 9.81;
const DAZED = 0.9;
export interface Motion {
  vx: number;
  vy: number;
  face: number;
  lean: number;
  down: number;
  sway: number;
  jolt: number /** Where in a stride a skater is, 0 to 1. */;
  beat: number /** How hard skates or a sled brake, 0 to 1. */;
  stop: number /** How the line of a team bends, in 1/m to the left. */;
  bend: number /** How far the back has come round, 0 to 1. */;
  drift: number /** The speed a bend took, in m/s, which comes back when it opens. */;
  due: number /** Where the front wheels of a car point, in radians to the right. */;
  wheel: number;
}
export interface Wish {
  /** The hand brake. */ hand?: boolean;
  ahead: number;
  side: number;
  go: number;
  brake: number;
  hurry: boolean;
  look: number;
}
export interface Lie {
  slope: number;
  most: number;
}
export const parked = (face = 0): Motion => ({
  vx: 0,
  vy: 0,
  face,
  lean: 0,
  down: 0,
  sway: 0,
  jolt: 0,
  beat: 0,
  stop: 0,
  bend: 0,
  drift: 0,
  due: 0,
  wheel: 0,
});
export const strain = (limit: Limit | undefined, speed: number): number =>
  limit ? Math.max(0, Math.min(1, (speed - limit.wobble) / (limit.throw - limit.wobble))) : 0;
export const helped = (assist: Assist | undefined, go: number, speed: number): number =>
  assist ? assist.push * go * Math.max(0, Math.min(1, (assist.until - speed) / assist.fade)) : 0;
export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const share = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
const FULL = 0.7,
  SOFTLY = 1.6,
  BENDS = 0.6,
  OWED = 8,
  GIVES = 6,
  FADES = 0.35,
  SLIDES = 3,
  SLIP_BRAKE = 0.55,
  HAND = 0.6;
/** A stick that is pushed forward and over at once reaches 0.7 to the side, so that is a full turn already. Half a stick stays gentle. */
export const steered = (side: number): number => Math.sign(side) * Math.min(1, Math.abs(side) / FULL) ** SOFTLY;
/** The pace at which this much stick bends as tightly as the row says. A rider brakes for a bend by himself; up to about half a stick there is no limit. */
export const bendPace = (row: Wheels, side: number, hurry: boolean): number => {
  const over = Math.min(1, (Math.abs(side) - BENDS) / (1 - BENDS)),
    top = hurry ? row.hurry : row.cruise;
  if (!row.bend || over <= 0) return Infinity;
  return (
    top +
    (Math.min(top, Math.sqrt(row.bend[hurry ? "hurry" : "cruise"] * G * row.carve * Math.tan(row.lean))) - top) * over
  );
};

export const steps = (dt: number, speed: number, most = 0.3): number =>
  Math.max(1, Math.ceil(dt / STEP - 1e-3), Math.ceil((speed * dt) / most));
export const build = (row: Feet, pace: number, hurry: boolean, dt: number): number =>
  hurry ? Math.min(row.hurry, Math.max(row.cruise, pace) + row.build * dt) : Math.max(row.cruise, pace - row.ease * dt);
export const walk = (row: Feet, m: Motion, w: Wish, pace: number, free: boolean, dt: number): void => {
  const long = Math.hypot(w.ahead, w.side),
    top = long > 1 ? pace / long : pace,
    c = Math.cos(w.look),
    s = Math.sin(w.look),
    gx = (c * w.ahead + s * w.side) * top,
    gy = (s * w.ahead - c * w.side) * top;
  const k = share(long > 0.01 ? row.gain : row.ease, dt);
  m.vx += (gx - m.vx) * k;
  m.vy += (gy - m.vy) * k;
  const speed = Math.hypot(m.vx, m.vy),
    goal = free ? (speed > 0.3 && long > 0.01 ? Math.atan2(m.vy, m.vx) : m.face) : w.look;
  m.face = wrap(m.face + wrap(goal - m.face) * share(row.turn, dt));
  m.lean *= 1 - share(8, dt);
};
const tumble = ({ skid }: Limit, m: Motion, dt: number): void => {
  const speed = Math.hypot(m.vx, m.vy),
    kept = speed > skid * dt ? 1 - (skid * dt) / speed : 0;
  m.down = Math.max(0, m.down - dt);
  m.jolt = Math.max(0, m.jolt - dt / DAZED);
  m.vx *= m.down ? kept : 0;
  m.vy *= m.down ? kept : 0;
  m.lean *= 1 - share(6, dt);
};
export const roll = (row: Wheels, m: Motion, w: Wish, lie: Lie, dt: number): void => {
  if (row.engine) {
    drive(row.engine, m, w, lie, dt);
    return;
  }
  const { limit, stroke, team } = row;
  if (limit && m.down > 0) {
    tumble(limit, m, dt);
    return;
  }
  if (m.jolt > 0) {
    m.jolt = Math.max(0, m.jolt - dt / DAZED);
    m.due = 0;
    w = { ...w, go: 0, brake: 0, side: 0 };
  }
  const c = Math.cos(m.face),
    s = Math.sin(m.face),
    pace = bendPace(row, w.side, w.hurry),
    top = Math.min(pace, w.hurry ? row.hurry : row.cruise),
    was = m.vx * c + m.vy * s,
    side = -m.vx * s + m.vy * c;
  let v = was,
    a = -lie.slope * G * row.slope;
  if (w.go > 0 && v < Math.min(top * w.go, lie.most))
    a +=
      (stroke ? shove(m.beat) : 1) * row.push * (w.go - (Math.max(0, v) / top) ** 3) +
      (Math.max(0, v) / top) * row.roll +
      helped(row.assist, w.go, v);
  else if (Math.abs(v) > 0.01) a -= Math.sign(v) * (row.roll + row.drag * v * v);
  if (row.climbs && w.go > 0 && v < Math.min(row.climbs.at * w.go, lie.most)) a = Math.max(a, row.climbs.push * w.go);
  v += a * dt;
  const hand = row.motor && w.hand ? HAND : 0,
    brake = Math.max(w.brake, hand),
    drifts = row.drift !== undefined && brake > 0.3 && Math.abs(w.side) > 0.5 && Math.hypot(v, side) > SLIDES,
    eased = v > pace ? Math.min(1, (v - pace) / 2) : 0,
    halted = Math.max(brake * (drifts ? SLIP_BRAKE : 1), v > lie.most ? Math.min(1, (v - lie.most) / 2) : 0),
    slow = Math.max(eased, halted) * row.brake * dt;
  m.drift += (Number(drifts) - m.drift) * share(drifts ? 7 : 5, dt);
  m.due =
    drifts || eased > halted ? Math.min(OWED, m.due + slow * 0.8) : w.brake > 0 ? 0 : m.due * Math.exp(-FADES * dt);
  if (m.due > 0 && w.go > 0 && w.brake <= 0 && pace === Infinity && v < Math.min(top * w.go, lie.most)) {
    const back = Math.min(m.due * 4, GIVES) * dt;
    v += back;
    m.due = Math.max(0, m.due - back);
  }
  if (v > 0) v = Math.max(0, v - slow);
  else if (w.brake > 0 && w.go <= 0) v = Math.max(-row.back * w.brake, v - w.brake * 2 * dt);
  else if (w.go <= 0) v = Math.min(0, v + (row.roll + 2) * dt);
  if (Math.abs(v) < 0.05 && w.go <= 0 && w.brake <= 0 && Math.abs(lie.slope) < 0.04) v = 0;
  const fast = Math.abs(v),
    near = strain(limit, fast);
  m.sway = limit && near ? m.sway + limit.rate * dt : stroke ? m.sway + dt : 0;
  if (stroke && w.go > 0.05 && m.stop < 0.5) m.beat = (m.beat + rate(stroke, fast) * dt) % 1;
  if (stroke || team) m.stop += ((w.brake > 0.4 && v > (stroke?.stop ?? 0.5) ? 1 : 0) - m.stop) * share(10, dt);
  m.down = limit && fast > limit.throw ? limit.down : 0;
  m.lean +=
    ((w.side + (limit ? Math.sin(m.sway * Math.PI * 2) * near * limit.shake : 0)) * row.lean * Math.min(1, fast / 4) -
      m.lean) *
    share(row.settle, dt);
  const grip = row.drift ? row.grip + (row.drift.grip - row.grip) * m.drift : row.grip,
    bend = Math.max(
      -fast / row.tight,
      Math.min(fast / row.tight, (G * row.carve * Math.tan(m.lean)) / Math.max(fast, 0.8)),
    ),
    spin =
      w.side * row.pivot * Math.max(0, 1 - fast / 1.5) +
      bend * Math.sign(v || 1) +
      (stroke && w.go <= 0 ? Math.sin(m.sway * 5.3) * 0.5 * shaky(stroke, fast) : 0) +
      (row.drift ? w.side * row.drift.spin * m.drift : 0);
  m.face = wrap(m.face - spin * dt);
  if (team)
    m.bend +=
      (Math.max(-team.bend, Math.min(team.bend, -spin / Math.max(fast, 1.2))) - m.bend) * share(team.settle, dt);
  const turned = -spin * dt,
    nc = Math.cos(m.face),
    ns = Math.sin(m.face),
    on = v * Math.cos(turned) + side * Math.sin(turned),
    slip = side * Math.cos(turned) - v * Math.sin(turned),
    held = slip * Math.exp(-grip * dt),
    ahead = Math.sign(on) * Math.sqrt(on * on + (slip * slip - held * held) * row.keep);
  m.vx = nc * ahead - ns * held;
  m.vy = ns * ahead + nc * held;
};
export const crowdPace = (
  row: Pick<Wheels, "crowd">,
  m: Motion,
  x: number,
  y: number,
  people: Iterable<{ x: number; y: number }>,
): number => {
  if (!row.crowd) return Infinity;
  const speed = Math.hypot(m.vx, m.vy);
  if (speed < 1.5) return Infinity;
  const ux = m.vx / speed,
    uy = m.vy / speed;
  let most = Infinity;
  for (const p of people) {
    const dx = p.x - x,
      dy = p.y - y,
      along = dx * ux + dy * uy,
      off = Math.abs(dx * uy - dy * ux);
    if (along < -1 || along > 14 || off > 1.6 + along * 0.05) continue;
    most = Math.min(most, 2.2 + (Math.max(0, along - 1.5) / row.crowd) * 0.9);
  }
  return most;
};
