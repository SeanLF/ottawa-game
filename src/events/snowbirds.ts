import { MathUtils } from "three";
import { CubicInterpolant, Vector3 } from "three";
import show from "./snowbirds.json" with { type: "json" };

export interface Placed {
  at: Vector3;
  ahead: Vector3;
  up: Vector3;
  smoke: boolean;
}
export const PLANES = 9,
  LASTS = show.lasts,
  FADES = show.fades;
const G = 9.81,
  SEEN = 0.15,
  FELT = 1.2,
  [X, Y, WEST] = show.axis,
  slots = show.slots as unknown as Record<string, number[][]>,
  forms = show.forms as [string, number][],
  smokes = show.smoke as [number[], number, number][],
  rolls = show.rolls as [number, number, number, number][];
const cosine = Math.cos((WEST * Math.PI) / 180),
  sine = Math.sin((WEST * Math.PI) / 180);
const way = (points: number[][]): ((t: number, into: Vector3) => Vector3) => {
  const line = new CubicInterpolant(
    Float64Array.from(points, ([t]) => t),
    Float64Array.from(
      points.flatMap(([, west, north, high]) => [
        X + west * cosine + north * sine,
        Y + west * sine - north * cosine,
        show.ground + high,
      ]),
    ),
    3,
    new Float64Array(3),
  );
  return (t, into) => into.fromArray(line.evaluate(t) as unknown as number[]);
};
const lead = way(show.lead),
  solos = new Map(show.solos.map(({ plane, own, path }) => [plane, { own, path: way(path) }]));
const frame = (where: (t: number, into: Vector3) => Vector3, t: number): { ahead: Vector3; up: Vector3 } => {
  const a = where(t - FELT, new Vector3()),
    b = where(t, new Vector3()),
    c = where(t + FELT, new Vector3()),
    up = a
      .add(c)
      .addScaledVector(b, -2)
      .divideScalar(FELT * FELT);
  up.z += G;
  const ahead = where(t + SEEN, c)
    .sub(where(t - SEEN, b))
    .normalize();
  return { ahead, up: up.addScaledVector(ahead, -up.dot(ahead)).normalize() };
};
const slot = (plane: number, t: number): number[] => {
  const k = Math.max(
      0,
      forms.findLastIndex(([, from]) => t >= from),
    ),
    now = slots[forms[k][0]][plane],
    before = slots[forms[Math.max(0, k - 1)][0]][plane],
    u = Math.min(1, Math.max(0, (t - forms[k][1]) / show.swaps)),
    s = MathUtils.smoothstep(u, 0, 1);
  return now.map(
    (v, n) => before[n] + (v - before[n]) * s + (n === 2 && k ? Math.sin(Math.PI * u) * show.apart[plane] : 0),
  );
};
const { at: BREAK, fan, turns: TURNS } = show.burst,
  last = frame(lead, BREAK),
  aside0 = new Vector3().crossVectors(last.ahead, last.up),
  SPEED = lead(BREAK + 1, new Vector3()).distanceTo(lead(BREAK, new Vector3()));
const formed = (plane: number, t: number): { at: Vector3; up: Vector3 } => {
  const [back, aside, over] = slot(plane, t),
    { ahead, up } = t < BREAK ? frame(lead, t) : { ahead: last.ahead.clone(), up: last.up.clone() },
    right = new Vector3().crossVectors(ahead, up),
    at = lead(t, new Vector3()).addScaledVector(ahead, -back).addScaledVector(right, aside).addScaledVector(up, over);
  if (t <= BREAK) return { at, up };
  const u = Math.min(1, (t - BREAK) / TURNS),
    flown = TURNS * (u ** 3 - u ** 4 / 2) + Math.max(0, t - BREAK - TURNS),
    turn = (fan[plane] * Math.PI) / 180;
  at.addScaledVector(aside0, Math.sin(turn) * SPEED * flown).addScaledVector(
    last.ahead,
    (Math.cos(turn) - 1) * SPEED * flown,
  );
  return {
    at,
    up: up.applyAxisAngle(
      ahead.applyAxisAngle(last.up, -turn * MathUtils.smoothstep(u, 0, 1)),
      Math.sin(Math.PI * u) * Math.sign(turn) * show.burst.leans,
    ),
  };
};
const smoking = (plane: number, t: number): boolean =>
  smokes.some(([who, from, to]) => t >= from && t < to && who.includes(plane));
const spot = (plane: number, t: number): { at: Vector3; up: Vector3 } => {
  const { at, up } = formed(plane, t),
    solo = solos.get(plane),
    own = solo
      ? MathUtils.smoothstep((t - solo.own[0]) / show.leaves, 0, 1) *
        MathUtils.smoothstep((solo.own[1] - t) / show.joins, 0, 1)
      : 0;
  return solo && own
    ? { at: at.lerp(solo.path(t, new Vector3()), own), up: up.lerp(frame(solo.path, t).up, own) }
    : { at, up };
};
export const placeOf = (plane: number, t: number): Placed => {
  const { at, up } = spot(plane, t),
    ahead = spot(plane, t + SEEN)
      .at.sub(spot(plane, t - SEEN).at)
      .normalize();
  up.addScaledVector(ahead, -up.dot(ahead)).normalize();
  for (const [who, from, lasts, turns] of rolls)
    if (who === plane && t > from && t < from + lasts)
      up.applyAxisAngle(ahead, MathUtils.smoothstep((t - from) / lasts, 0, 1) * turns * Math.PI * 2);
  return { at, ahead, up, smoke: smoking(plane, t) };
};
export const whereIs = (plane: number, t: number): Vector3 => spot(plane, t).at;
