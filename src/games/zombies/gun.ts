export interface Gun {
  rounds: number;
  ready: number;
  filled: number | null;
  shot: number /** What he carries besides; without it there is no end. */;
  spare?: number /** How many are in it once it is loaded. */;
  to?: number;
}
export interface Make {
  rounds: number;
  every: number;
  reloads: number /** Round by round, each of them taking `reloads`. */;
  one?: boolean;
}
export const loaded = ({ rounds }: Make, spare?: number): Gun => ({
  rounds,
  ready: 0,
  filled: null,
  shot: -9,
  ...(spare !== undefined && { spare }),
});
const holding = (gun: Gun, rounds: number): Gun => ({
  ...gun,
  rounds,
  ...(gun.spare !== undefined && { spare: gun.spare - (rounds - gun.rounds) }),
});
export const settle = (gun: Gun, make: Make, t: number): Gun => {
  if (gun.filled === null) return gun;
  const to = gun.to ?? make.rounds;
  if (t >= gun.filled) return { ...holding(gun, to), filled: null };
  const rounds = make.one ? Math.max(gun.rounds, to - Math.ceil((gun.filled - t) / make.reloads - 1e-9)) : gun.rounds;
  return rounds === gun.rounds ? gun : holding(gun, rounds);
};
export const reload = (gun: Gun, make: Make, t: number): Gun => {
  const more = Math.min(make.rounds - gun.rounds, gun.spare ?? Infinity);
  return gun.filled !== null || more <= 0
    ? gun
    : { ...gun, to: gun.rounds + more, filled: t + make.reloads * (make.one ? more : 1) };
};
/** A box of rounds: two magazines more to carry, or in the gun at once where nobody counts them. */
export const given = (gun: Gun, make: Make): Gun =>
  gun.spare === undefined
    ? { ...gun, rounds: make.rounds * 2, filled: null }
    : { ...gun, spare: gun.spare + make.rounds * 2 };
/** He runs off while loading: the magazine stays as it was, and he has to begin again. */
export const broken = (gun: Gun): Gun => (gun.filled === null ? gun : { ...gun, filled: null });
export const fire = (gun: Gun, make: Make, t: number): { gun: Gun; bang: boolean } => {
  const now = settle(gun, make, t);
  if (now.filled !== null && make.one && now.rounds > 0)
    return { gun: { ...now, filled: null, ready: t + SHUTS }, bang: false };
  if (now.filled !== null || t < now.ready) return { gun: now, bang: false };
  if (now.rounds < 1) return { gun: reload(now, make, t), bang: false };
  const next = { ...now, rounds: now.rounds - 1, ready: t + make.every, shot: t };
  return { gun: next.rounds ? next : reload(next, make, t + make.every), bang: true };
};

/** A gun that is loaded round by round can be closed and fired before it is full; so long that takes. */
const SHUTS = 0.08,
  /** Between these shares of the recorded loading his hand goes from his belt to the gun. */ BELT = 0.3,
  GATE = 0.5;
/** Where his hands are in the recorded loading, from 0 to 1. Round by round they go to and fro, and are at the gun when a round goes in. */
export const handsAt = ({ filled }: Gun, make: Make, t: number): number => {
  if (filled === null) return 0;
  const left = (filled - t) / make.reloads;
  if (!make.one) return Math.min(1, 1 - left);
  return left > make.rounds ? 0 : BELT + (GATE - BELT) * (0.5 + 0.5 * Math.cos(2 * Math.PI * left));
};
/** The steps of loading, by the share of its time that has passed. */
export const STEPS = [
  ["out", 0.12],
  ["in", 0.52],
  ["slide", 0.84],
] as const;
/** The steps that came between two moments of loading. */
export const stepped = (before: number, now: number): (typeof STEPS)[number][0][] =>
  STEPS.filter(([, at]) => before < at && now >= at).map(([is]) => is);

export type Triple = readonly [number, number, number];
export interface Body {
  x: number;
  y: number;
  z: number;
  face: number;
  size: number;
  wide?: number;
  lean?: number /** Where the middle of the head is, for a body of 1 in size: metres ahead of the feet, and above them. */;
  head?: readonly [ahead: number, high: number];
}
export type Part = "head" | "chest" | "belly" | "leg";
type Side = "left" | "middle" | "right";
/** How a shot came in: its way as a unit vector (east, north, up), how high above his feet it hit, on which side as he sees it, and how hard; 1 is the pistol. */
export interface Blow {
  way: { x: number; y: number; z: number };
  high: number;
  side: Side;
  push: number /** What he struck with, when it was no shot. */;
  by?: string /** A stone or seeds, which hurt nobody. */;
  soft?: "stone" | "seeds" | "air";
}
const LEAN = 0.24,
  HEAD = { high: 1.52, wide: 0.17 },
  TRUNK = { low: 0.25, high: 1.3, wide: 0.27 },
  FLAT = 0.7,
  GAP = 0.2;
/** Where head and trunk of a body are now. Whoever crawls has the trunk along the ground. */
const shape = ({ face, size, wide = 1, lean = LEAN, head: [ahead, up] = [lean, HEAD.high] }: Body) => {
  const flat = up < FLAT,
    dx = Math.cos(face) * ahead * size,
    dy = Math.sin(face) * ahead * size;
  return {
    dx,
    dy,
    up: up * size,
    round: HEAD.wide * size * wide,
    low: (flat ? 0 : TRUNK.low) * size,
    top: (flat ? up : Math.min(TRUNK.high, up - GAP)) * size,
    broad: TRUNK.wide * (flat ? 1.3 : 1) * size * wide,
    aims: (flat ? [0.2] : [1.1, 0.7]).map((v) => v * size),
  };
};
const ball = (from: Triple, way: Triple, at: Triple, wide: number): number | null => {
  const d = at.map((v, k) => v - from[k]),
    along = d[0] * way[0] + d[1] * way[1] + d[2] * way[2],
    off = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 - along ** 2;
  return along > 0 && off < wide * wide ? along - Math.sqrt(wide * wide - off) : null;
};
const post = (
  from: Triple,
  way: Triple,
  x: number,
  y: number,
  low: number,
  high: number,
  wide: number,
): number | null => {
  const flat = way[0] ** 2 + way[1] ** 2,
    dx = x - from[0],
    dy = y - from[1];
  if (flat < 1e-6) return null;
  const middle = (dx * way[0] + dy * way[1]) / flat,
    off = Math.abs(dx * way[1] - dy * way[0]) / Math.sqrt(flat);
  if (off > wide) return null;
  const t = middle - Math.sqrt((wide * wide - off * off) / flat),
    z = from[2] + way[2] * t;
  return t > 0 && z > low && z < high ? t : null;
};
const LEGS = 0.78,
  BELLY = 1.02,
  MIDDLE = 0.08;
const partAt = (high: number): Part => (high < LEGS ? "leg" : high < BELLY ? "belly" : "chest");
export interface Struck<T> {
  body: T;
  part: Part;
  side: Side;
  high: number;
  far: number;
}
export const struck = <T extends Body>(
  from: Triple,
  way: Triple,
  bodies: Iterable<T>,
  reach: number,
): Struck<T> | null => {
  let best: { body: T; head: boolean; far: number } | null = null;
  for (const body of bodies) {
    const { x, y, z } = body,
      { dx, dy, up, round, low, top, broad } = shape(body);
    for (const [part, far] of [
      ["head", ball(from, way, [x + dx, y + dy, z + up], round)],
      ["body", post(from, way, x + dx * 0.4, y + dy * 0.4, z + low, z + top, broad)],
    ] as const)
      if (far !== null && far < (best?.far ?? reach)) best = { body, head: part === "head", far };
  }
  if (!best) return null;
  const { body, head, far } = best,
    [x, y, z] = from.map((v, k) => v + way[k] * far),
    high = z - body.z,
    off = (y - body.y) * Math.cos(body.face) - (x - body.x) * Math.sin(body.face);
  return {
    body,
    part: head ? "head" : partAt(high / body.size),
    side: Math.abs(off) < MIDDLE * body.size ? "middle" : off > 0 ? "left" : "right",
    high,
    far,
  };
};
/** A box that stands along its own way: a car or a bus, in metres from its middle. */
export interface Box {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  front: number;
  rear: number;
  half: number;
  low: number;
  high: number;
}
interface Car {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  front: number;
  rear: number;
  wide: number;
  tall: number /** It is as wide as its walls, so a mark lies on them. */;
  flush?: boolean;
}
/** The box round a car, a little larger than it is, because its rides know their width without the mirrors. */
export const boxOf = <T extends Car>(car: T): Box & { car: T } => {
  const { x, y, z, dx, dy, front, rear, wide, tall, flush = false } = car;
  return {
    x,
    y,
    z,
    dx,
    dy,
    front: front + 0.05,
    rear: rear - 0.05,
    half: wide / 2 + (flush ? 0 : 0.2),
    low: 0.1,
    high: tall + 0.05,
    car,
  };
};
/** Where a shot meets the nearest of these boxes, and the side of it that it hits. */
export const boxed = <T extends Box>(
  from: Triple,
  way: Triple,
  boxes: Iterable<T>,
  reach: number,
): { box: T; far: number; normal: Triple } | null => {
  let best: { box: T; far: number; normal: Triple } | null = null;
  for (const box of boxes) {
    const { dx, dy } = box,
      px = from[0] - box.x,
      py = from[1] - box.y,
      at = [px * dx + py * dy, py * dx - px * dy, from[2] - box.z],
      to = [way[0] * dx + way[1] * dy, way[1] * dx - way[0] * dy, way[2]],
      span = [
        [box.rear, box.front],
        [-box.half, box.half],
        [box.low, box.high],
      ];
    let enters = 0,
      leaves = best?.far ?? reach,
      axis = -1;
    for (let k = 0; k < 3; k += 1) {
      if (Math.abs(to[k]) < 1e-9) {
        if (at[k] < span[k][0] || at[k] > span[k][1]) leaves = -1;
        continue;
      }
      const a = (span[k][0] - at[k]) / to[k],
        b = (span[k][1] - at[k]) / to[k];
      if (Math.min(a, b) > enters) {
        enters = Math.min(a, b);
        axis = k;
      }
      leaves = Math.min(leaves, Math.max(a, b));
    }
    if (axis < 0 || enters >= leaves) continue;
    const s = -Math.sign(to[axis]);
    best = {
      box,
      far: enters,
      normal: axis === 0 ? [dx * s, dy * s, 0] : axis === 1 ? [-dy * s, dx * s, 0] : [0, 0, s],
    };
  }
  return best;
};
export const helped = (from: Triple, way: Triple, bodies: Iterable<Body>, cone: number, reach: number): Triple => {
  let best = cone,
    to = way;
  for (const body of bodies) {
    const { x, y, z } = body,
      { dx, dy, up, round, broad, aims } = shape(body);
    for (const [high, wide, share] of [[up, round, 1], ...aims.map((v) => [v, broad, 0.4])]) {
      const d = [x + dx * share - from[0], y + dy * share - from[1], z + high - from[2]],
        far = Math.hypot(...d),
        along = (d[0] * way[0] + d[1] * way[1] + d[2] * way[2]) / far,
        off = Math.acos(Math.min(1, along)) - Math.atan2(wide, far);
      if (far < reach && off < best) {
        best = off;
        to = [d[0] / far, d[1] / far, d[2] / far];
      }
    }
  }
  return to;
};

export interface Spring {
  at: number;
  speed: number;
}
export interface Coil {
  stiff: number;
  damp: number;
}
/** The view comes back without swinging; what he holds in his hands swings once past its rest. */
export const HANDS: Coil = { stiff: 520, damp: 25 };
const VIEW: Coil = { stiff: 230, damp: 25 };
export const REST: Spring = { at: 0, speed: 0 };
export const sprung = ({ at, speed }: Spring, dt: number, { stiff, damp }: Coil = VIEW): Spring => {
  const n = Math.max(1, Math.ceil(dt / 0.008)),
    h = dt / n;
  let a = at,
    v = speed;
  for (let k = 0; k < n; k += 1) {
    v += (-stiff * a - damp * v) * h;
    a += v * h;
  }
  return { at: a, speed: v };
};
export const pushed = ({ at, speed }: Spring, by: number): Spring => ({ at, speed: speed + by });
