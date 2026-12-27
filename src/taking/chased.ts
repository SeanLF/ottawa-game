import { type Engine } from "../player/drive.ts";
import { type Motion, parked, rows } from "../player/move.ts";
import { smoothed } from "../player/route.ts";
import { shoved, turned, type Twist } from "../player/shoved.ts";
import { sees } from "./chase.ts";
import { lanesOf, type Spot } from "./lanes.ts";
import { CLEAN, did, pass, waits } from "./leaves.ts";
import { gives, rules as law } from "./law.ts";
import { ahead, along, bends, fits, goes, paceOf } from "./pilot.ts";
import { begun, type Chase, type City, type Him, pursued, type Rules, rules } from "./pursuit.ts";
import { follows, type Looks, NONE, notices, pace, type Search } from "./search.ts";

/** A town for the tests: straight streets of two lanes, 90 by 120 metres apart, with houses from the sidewalk on. */
const TOWN = { wide: 90, long: 120, many: 14, half: 8 };
export const town = () => {
  const { wide, long, many } = TOWN,
    id = (i: number, j: number) => j * (many + 1) + i,
    ways: number[][] = [];
  for (let j = 0; j <= many; j += 1)
    for (let i = 0; i <= many; i += 1) {
      if (i < many)
        ways.push([id(i, j), id(i + 1, j), 1, 1, 3.4, 50, 2, 0, 0, i * wide, j * long, (i + 1) * wide, j * long]);
      if (j < many)
        ways.push([id(i, j), id(i, j + 1), 1, 1, 3.4, 50, 2, 0, 0, i * wide, j * long, i * wide, (j + 1) * long]);
    }
  const lanes = lanesOf({ ways, trim: Array.from({ length: (many + 1) ** 2 }, () => 6) });
  const gap = (v: number, each: number): number => Math.abs(v - Math.round(v / each) * each),
    solid = (x: number, y: number): boolean => gap(x, wide) > TOWN.half && gap(y, long) > TOWN.half;
  return { lanes, solid };
};
export interface Driver {
  /** He turns at every such crossing. */ turns: number /** The share of his grip that he uses, and how fast he goes at most. */;
  care: number;
  top: number /** Out of sight for so many seconds he stops, leaves the car and goes into a house. */;
  hides?: number;
}
const /** Seconds from the car to the door. */ DOOR = 2.5;
const FAR_OFF: Rules = { ...rules, near: { ...rules.near, places: [] } };
/** Somebody drives through the town with the car model of the game and takes the corners the way `driver` says. It tells how long the police needed to lose him, or null when he was caught or they were still there. */
export const flees = (
  leaves: number,
  driver: Driver,
  seconds: number,
  toss: () => number,
  r: Rules = FAR_OFF,
  each?: (s: { t: number; him: Him; chase: Chase; leaves: number }) => void,
): { lost: number | null; caught: number | null; pushes: number; met: number | null; top: number } => {
  const { lanes, solid } = town(),
    { wide, long, many } = TOWN,
    e = rows.car.engine as Engine,
    m: Motion = parked(0),
    at = { x: 5 * wide + 20, y: 6 * long - 1.7 },
    chase = begun(),
    twist: Twist = { spin: 0 },
    dt = 1 / 60;
  const him: Him = {
    ...at,
    z: 0,
    face: 0,
    dx: 1,
    dy: 0,
    vx: 0,
    vy: 0,
    v: 0,
    speed: 0,
    front: 2.4,
    rear: -2.3,
    wide: 1.9,
    sits: "car",
    heavy: 1600,
    gone: false,
    calm: false,
    seen: 1,
  };
  let line: Spot[] = [],
    k = 0,
    stuck = 0,
    backs = -9,
    i = 5,
    j = 6,
    di = 1,
    dj = 0,
    since = 0,
    now = did(CLEAN, { ...gives.ride, leaves }, true, 0, law),
    pushes = 0,
    met: number | null = null,
    top = 0,
    held: number | null = null,
    search: Search = NONE,
    looks: Looks = { ride: "red", suit: null },
    stops = 0,
    sight = 0;
  /** The next corners of his way, in the lane on his right. */
  const more = (): void => {
    const way: number[] = [him.x, him.y];
    for (let n = 0; n < 6; n += 1) {
      i += di;
      j += dj;
      since += 1;
      const blocked = i + di < 1 || i + di >= many || j + dj < 1 || j + dj >= many,
        corner = since >= driver.turns || blocked,
        [oi, oj] = [di, dj];
      if (corner) {
        since = 0;
        const left = toss() < 0.5 ? 1 : -1,
          fits2 = (s: number): boolean => {
            const a = i - dj * s,
              b = j + di * s;
            return a >= 1 && a < many && b >= 1 && b < many;
          },
          s = fits2(left) ? left : -left;
        [di, dj] = [-dj * s, di * s];
      }
      way.push(i * wide + (oj + (corner ? dj : 0)) * 1.7, j * long - (oi + (corner ? di : 0)) * 1.7);
    }
    line = smoothed(way, 11, 2);
    k = 0;
  };
  const city: City = {
    lanes,
    solid,
    things: (car) =>
      chase.cars
        .filter((c) => c !== car)
        .map((c) => ({
          ...c.size,
          x: c.x,
          y: c.y,
          z: 0,
          dx: Math.cos(c.m.face),
          dy: Math.sin(c.m.face),
          v: paceOf(c.m),
        })),
    people: () => [],
    sees: (a, b, far) => sees(a, b, far, solid),
    inView: (p) => sees(him, p, 300, solid),
    enters: () => true,
    leaves: () => {},
  };
  for (let t = dt; t < seconds; t += dt) {
    if (line.length - k < 60) {
      const rest = line.slice(k);
      if (rest.length < 30) more();
    }
    k = along(line, k, him);
    const v = paceOf(m);
    let want = Math.min(driver.top, bends(line, k, v, e, driver.care, driver.top));
    stuck = Math.abs(v) < 0.5 ? stuck + dt : 0;
    if (stuck > 0.8) {
      stuck = 0;
      backs = t;
    }
    if (t - backs < 1.1) want = -5;
    if (driver.hides && !him.gone && t - sight > driver.hides) {
      want = stuck = 0;
      if (him.speed < 0.3 && (stops += dt) > DOOR) {
        looks = { ride: "", suit: null };
        Object.assign(him, { gone: true, sits: "foot", front: 0.3, rear: -0.3, wide: 0.6 });
      }
    }
    if (him.gone) want = stuck = 0;
    goes(e, him, m, ahead(line, k, 5 + Math.max(0, v) * 0.4), want, dt);
    turned(m, twist, dt);
    const x = him.x + m.vx * dt,
      y = him.y + m.vy * dt;
    if (fits({ x, y }, m.face, him, solid) || !fits(him, m.face, him, solid)) {
      him.x = x;
      him.y = y;
    } else {
      m.vx *= -0.2;
      m.vy *= -0.2;
    }
    Object.assign(him, {
      face: m.face,
      dx: Math.cos(m.face),
      dy: Math.sin(m.face),
      vx: m.vx,
      vy: m.vy,
      v: paceOf(m),
      speed: Math.hypot(m.vx, m.vy),
    });
    top = Math.max(top, him.speed);
    const out = pursued(chase, him, city, { leaves: now.leaves, also: false, t, dt, toss }, r),
      seen = out.seen || out.told;
    him.seen = notices(search, looks, r);
    for (const s of out.shoves) {
      shoved(m, twist, s);
      if (s.into > 1) pushes += 1;
    }
    if (met === null && out.seen) met = t;
    held = out.held;
    if (held !== null) return { lost: null, caught: t, pushes, met, top };
    if (seen) {
      sight = t;
      stops = 0;
    }
    search = follows(search, { ...him, looks }, { seen, knows: out.knows, t });
    now = pass(seen ? now : waits(now, dt, pace(search, { ...him, looks }, now.leaves, t, r)), seen, t, law);
    each?.({ t, him, chase, leaves: now.leaves });
    if (!now.leaves) return { lost: t, caught: null, pushes, met, top };
  }
  return { lost: null, caught: null, pushes, met, top };
};
