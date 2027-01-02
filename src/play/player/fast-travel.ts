import { MathUtils } from "three";
import { wrap } from "../../base/core/angle-wrap.ts";
import { roomy } from "../../place/ground/bridges/ramp-landings.ts";
import { clock, follow, gentle, heights, type Ride, ride, seat, standing } from "./fast-travel-path.ts";
import { empty, type Net, net, route, type Spot, smoothed } from "./route.ts";

export interface Rush {
  ride: Ride;
  pace: number;
  off: number;
  lift: number;
  look: number;
  tilt: number;
  face: number | null;
  rise: number;
  t: number;
  from: number;
  dx: number;
  dy: number;
  since: number;
  speed: number;
  way: number;
  ready: boolean;
  view: number;
  leg: number;
  street: boolean;
  s: number;
  trim: { from: number; end: number } | null;
}
export interface Ground {
  height: (x: number, y: number) => number | null;
  far: (x: number, y: number) => number | null;
  deck: (x: number, y: number) => number | null;
  solid: (x: number, y: number) => boolean;
  known: (x: number, y: number) => boolean;
  above: (ax: number, ay: number, bx: number, by: number) => number;
  ready: (x: number, y: number) => boolean;
  clearSpot: (x: number, y: number) => [number, number];
  ice?: (x: number, y: number) => number | null;
  wet?: (x: number, y: number) => number | null;
}
export interface Moment {
  x: number;
  y: number;
  eye: number;
  lift: number;
  look: number;
  tilt: number;
  t: number;
  face: number;
}
const BESIDE = 2,
  NEAR = 10,
  ASIDE = 4.6,
  UP = 0.07,
  SLICE = 2500,
  CLOSE = 4,
  TURN = 0.7,
  LAND = 0.6,
  ARRIVE = 0.7,
  TILT = 0.02,
  FULL = 700,
  STICK = 0.3;
export const dash = (walks: Promise<number[][]>, later: boolean, land: Ground) => {
  let streets: Net | null = null,
    held: number[][] | null = null;
  walks.then(
    async (all) => {
      held = all;
      if (later) return;
      const into = empty();
      for (let k = 0; k < all.length; k += SLICE) {
        net(all.slice(k, k + SLICE), into);
        await new Promise((go) => {
          setTimeout(go, 20);
        });
      }
      streets = into;
    },
    (e) => {
      console.warn("no streets to run along", String(e));
    },
  );
  const open = (at: readonly number[]): boolean => {
    let bad = 0,
      n = 0;
    for (let k = 2; k < at.length; k += 2) {
      const dx = at[k] - at[k - 2],
        dy = at[k + 1] - at[k - 1],
        parts = Math.ceil(Math.hypot(dx, dy) / CLOSE);
      for (let p = 0; p < parts; p += 1) {
        const x = at[k - 2] + (dx * p) / parts,
          y = at[k - 1] + (dy * p) / parts;
        if (land.known(x, y)) {
          n += 1;
          if (land.solid(x, y) && land.deck(x, y) === null) bad += 1;
        }
      }
    }
    return !n || bad === 0;
  };
  const ground = (x: number, y: number): number | null => {
    const base = land.height(x, y) ?? land.far(x, y),
      water = land.ice?.(x, y) ?? land.wet?.(x, y) ?? null;
    return standing(base, water);
  };
  const plan = (from: Spot, to: Spot, eye: number | null): Ride | null => {
    if (later && held) streets ??= net(held);
    const way =
      streets && route(streets, from, to, open, (a, b) => !land.known(b.x, b.y) || land.above(a.x, a.y, b.x, b.y) < 1);
    if (!way) return null;
    const at = smoothed(way),
      levels = at.map(({ x, y }) => ({ ground: ground(x, y), deck: land.deck(x, y) }));
    if (
      at.length < 3 ||
      levels.some((l) => l.ground === null && l.deck === null) ||
      at.some(({ x, y }) => land.known(x, y) && land.solid(x, y) && land.deck(x, y) === null)
    )
      return null;
    return ride(
      at,
      heights(
        levels.map(({ ground: g, deck }) => ({ ground: g ?? (deck as number), deck })),
        eye,
      ),
    );
  };
  const legOf = ({ at, long }: Ride): number => {
    const { x, y } = at[at.length - 1];
    let k = at.length - 1;
    const way = Math.atan2(y - at[k - 1].y, x - at[k - 1].x);
    while (k > 1 && Math.abs(wrap(Math.atan2(at[k].y - at[k - 1].y, at[k].x - at[k - 1].x) - way)) < 0.02) k -= 1;
    return Math.min(long, Math.hypot(x - at[k].x, y - at[k].y));
  };
  const settled = (x: number, y: number): boolean =>
    [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].every(([a, b]) => land.ready(x + a * ASIDE, y + b * ASIDE));
  const halt = (r: Rush, goal: Spot): Spot | null => {
    if (r.street || !settled(goal.x, goal.y) || roomy(land.solid, goal.x, goal.y)) return null;
    r.street = true;
    const { at, far, long } = r.ride,
      back = Math.min(long - r.s, Math.max(0, r.leg - BESIDE));
    let k = at.length - 1;
    while (k > 0 && long - far[k] < back) k -= 1;
    let [x, y] = land.clearSpot(at[k].x, at[k].y);
    if (Math.hypot(x - at[k].x, y - at[k].y) > NEAR) [x, y] = [at[k].x, at[k].y];
    Object.assign(r, {
      trim: { from: r.s, end: far[k] },
      dx: x - at[k].x,
      dy: y - at[k].y,
      from: r.from || Math.min(r.t, 0.95),
      face: Math.atan2(goal.y - y, goal.x - x),
      rise: UP,
    });
    return { x, y };
  };
  const begin = (
    r: Ride,
    now: { lift: number; look: number; tilt: number },
    face: number | null,
    tilt: number | null,
  ): Rush => ({
    ride: r,
    pace: 1,
    off: 0,
    ...now,
    face,
    rise: tilt ?? TILT,
    t: 0,
    from: 0,
    dx: 0,
    dy: 0,
    since: performance.now(),
    speed: 0,
    way: r.face[0],
    ready: false,
    view: now.look,
    leg: legOf(r),
    street: false,
    s: 0,
    trim: null,
  });
  const move = (
    r: Rush,
    t: number,
    goal: Spot,
    floor: (x: number, y: number, z: number) => number | null,
    dt: number,
  ): Moment => {
    r.ready = settled(goal.x, goal.y);
    const [next, pace] = clock(t, r.pace, r.ready, r.ride.lasts, dt),
      late = next > r.from ? gentle((next - r.from) / (1 - r.from || 1)) : 0,
      p = seat(r.ride, next, r.trim),
      first = next * r.ride.lasts,
      k = MathUtils.smoothstep(first / TURN, 0, 1),
      q = MathUtils.smoothstep((next - ARRIVE) / (1 - ARRIVE), 0, 1),
      x = p.x + r.dx * late,
      y = p.y + r.dy * late,
      real = floor(x, y, p.z);
    r.pace = pace;
    r.t = next;
    r.s = p.s;
    if (real !== null && Math.abs(real - p.z) < CLOSE) r.off += (real - p.z - r.off) * (1 - Math.exp(-10 * dt));
    r.speed = p.speed * pace;
    r.way = p.face;
    const street = r.look + wrap(p.face - r.look) * k;
    return {
      x,
      y,
      eye: p.z + r.off,
      lift: r.lift * (1 - MathUtils.smoothstep(first / LAND, 0, 1)),
      look: (r.view = follow(r.view, r.face === null ? street : street + wrap(r.face - street) * q, dt)),
      tilt: r.tilt + (TILT - r.tilt) * k + (r.rise - TILT) * q,
      t: next,
      face: p.face,
    };
  };
  const shift = (r: Rush, t: number, was: Spot, to: Spot, face: number | null, tilt: number | null): void => {
    if (r.street) return;
    r.dx += to.x - was.x;
    r.dy += to.y - was.y;
    r.from = Math.min(t, 0.95);
    r.face = face ?? r.face;
    r.rise = tilt ?? r.rise;
  };
  return {
    plan,
    begin,
    move,
    shift,
    halt,
    settled,
    ground,
    known: () => (later ? held : streets) !== null,
    full: (r: Rush): number => Math.min(1, r.speed / FULL) ** 0.6,
  };
};
export const wake = () => {
  let at = 0,
    clear = false;
  const mark = (e: Event) => {
    if (!(e instanceof KeyboardEvent) || !(e.repeat || ["Meta", "Control", "Alt", "Shift"].includes(e.key)))
      at = Math.max(at, e.timeStamp);
  };
  addEventListener("keydown", mark, true);
  addEventListener("pointerdown", mark, true);
  return {
    start: (): void => {
      clear = false;
    },
    called: (since: number, stick: number, pressed: boolean): boolean => {
      if (!pressed) clear = true;
      return at > since || stick > STICK || (pressed && clear);
    },
  };
};
